import type {
  ApiErrorResponse,
  EvaluateRequest,
  EvaluateResponse,
} from '../../types/calculator';

export class CalculatorApiError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly position?: number;

  constructor(code: string, message: string, status: number, position?: number) {
    super(message);
    this.name = 'CalculatorApiError';
    this.code = code;
    this.status = status;
    this.position = position;
  }
}

const API_BASE_URL = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').replace(
  /\/+$/,
  '',
);

const DEFAULT_TIMEOUT_MS = 10_000;

export async function evaluateExpression(
  request: EvaluateRequest,
  signal?: AbortSignal,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<EvaluateResponse> {
  const controller = new AbortController();
  let timedOut = false;

  const onCallerAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    signal.addEventListener('abort', onCallerAbort, { once: true });
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/v1/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
      signal: controller.signal,
    });
  } catch (err) {
    if (timedOut) {
      throw new CalculatorApiError(
        'TIMEOUT',
        'The calculator server took too long to respond. Please try again.',
        0,
      );
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new CalculatorApiError(
      'NETWORK_ERROR',
      'Unable to reach the calculator server. Please check your connection.',
      0,
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onCallerAbort);
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new CalculatorApiError(
      'INVALID_RESPONSE',
      'Received an invalid response from the server.',
      response.status,
    );
  }

  if (!response.ok) {
    const errPayload = data as Partial<ApiErrorResponse>;
    const detail = errPayload?.error;
    throw new CalculatorApiError(
      detail?.code ?? 'API_ERROR',
      detail?.message ?? `Request failed with status ${response.status}`,
      response.status,
      detail?.position,
    );
  }

  const parsed = data as Partial<EvaluateResponse>;
  if (typeof parsed.result !== 'number' || !Number.isFinite(parsed.result)) {
    throw new CalculatorApiError(
      'INVALID_RESPONSE',
      'Server returned a non-finite numeric result.',
      response.status,
    );
  }

  return {
    expression: parsed.expression ?? request.expression,
    result: parsed.result,
    angleMode: parsed.angleMode ?? request.angleMode,
  };
}
