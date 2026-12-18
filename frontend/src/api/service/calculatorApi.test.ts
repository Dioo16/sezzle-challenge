import { afterEach, describe, expect, it, vi } from 'vitest';
import { CalculatorApiError, evaluateExpression } from './calculatorApi';

describe('evaluateExpression', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('submits expression and angleMode and returns parsed result', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          expression: 'sin(30) + sqrt(25) * 2',
          result: 10.5,
          angleMode: 'DEG',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const res = await evaluateExpression({
      expression: 'sin(30) + sqrt(25) * 2',
      angleMode: 'DEG',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/evaluate',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expression: 'sin(30) + sqrt(25) * 2',
          angleMode: 'DEG',
        }),
      }),
    );
    expect(res).toEqual({
      expression: 'sin(30) + sqrt(25) * 2',
      result: 10.5,
      angleMode: 'DEG',
    });
  });

  it('throws CalculatorApiError with structured details on 4xx responses', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: {
            code: 'DIVISION_BY_ZERO',
            message: 'division by zero',
            position: 4,
          },
        }),
        { status: 422, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await expect(
      evaluateExpression({ expression: '10 / 0', angleMode: 'RAD' }),
    ).rejects.toMatchObject({
      name: 'CalculatorApiError',
      code: 'DIVISION_BY_ZERO',
      message: 'division by zero',
      status: 422,
      position: 4,
    });
  });

  it('throws NETWORK_ERROR when fetch fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(
      evaluateExpression({ expression: '1 + 1', angleMode: 'RAD' }),
    ).rejects.toBeInstanceOf(CalculatorApiError);

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(
      evaluateExpression({ expression: '1 + 1', angleMode: 'RAD' }),
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR', status: 0 });
  });

  it('throws INVALID_RESPONSE when server returns invalid JSON', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('not-json', { status: 500 }),
    );

    await expect(
      evaluateExpression({ expression: '1 + 1', angleMode: 'RAD' }),
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE', status: 500 });
  });

  it('rethrows AbortError without wrapping', async () => {
    const abortErr = new DOMException('Aborted', 'AbortError');
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(abortErr);

    await expect(
      evaluateExpression({ expression: '1 + 1', angleMode: 'RAD' }),
    ).rejects.toBe(abortErr);
  });

  it('throws TIMEOUT when request exceeds timeoutMs', async () => {
    vi.useFakeTimers();
    try {
      vi.spyOn(globalThis, 'fetch').mockImplementationOnce(
        (_input, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              reject(new DOMException('Aborted', 'AbortError'));
            });
          }),
      );

      const promise = evaluateExpression({ expression: '1 + 1', angleMode: 'RAD' }, undefined, 50);
      const assertion = expect(promise).rejects.toMatchObject({
        code: 'TIMEOUT',
        status: 0,
      });
      await vi.advanceTimersByTimeAsync(60);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });
});
