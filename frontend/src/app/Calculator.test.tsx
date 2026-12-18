import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Calculator } from './Calculator';

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Calculator component', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders display, controls, keypad, and empty history state', () => {
    render(<Calculator />);

    expect(screen.getByRole('heading', { name: /^calculator$/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sine' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Square' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Square root' })).toBeInTheDocument();
    expect(screen.getByLabelText('Mathematical expression')).toHaveValue('');
    expect(screen.getByLabelText('Mathematical expression')).toHaveAttribute('placeholder', '0');
    expect(screen.getByTestId('calculator-result')).toBeEmptyDOMElement();
    expect(screen.queryByRole('button', { name: 'RAD' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('angle-mode-indicator')).not.toBeInTheDocument();
    expect(screen.getByText(/no calculations yet/i)).toBeInTheDocument();
  });

  it('builds an expression via keypad buttons and delegates evaluation to the backend API', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockJsonResponse({
        expression: 'sin(30)+sqrt(25)*2',
        result: 10.5,
        angleMode: 'DEG',
      }),
    );

    render(<Calculator />);

    await user.click(screen.getByRole('button', { name: 'Scientific' }));
    await user.click(screen.getByRole('button', { name: 'Sine' }));
    await user.click(screen.getByRole('button', { name: '3' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(screen.getByRole('button', { name: 'Right parenthesis' }));
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await user.click(screen.getByRole('button', { name: 'Square root' }));
    await user.click(screen.getByRole('button', { name: '2' }));
    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: 'Right parenthesis' }));
    await user.click(screen.getByRole('button', { name: 'Multiply' }));
    await user.click(screen.getByRole('button', { name: '2' }));
    await user.click(screen.getByRole('button', { name: 'Evaluate expression' }));

    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('10.5');
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body).toEqual({
      expression: 'sin(30)+sqrt(25)*2',
      angleMode: 'DEG',
    });
  });

  it('switches between DEG and RAD and sends selected mode to backend', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockJsonResponse({
        expression: 'cos(pi)',
        result: -1,
        angleMode: 'RAD',
      }),
    );

    render(<Calculator />);

    await user.click(screen.getByRole('button', { name: 'Scientific' }));
    await user.click(screen.getByRole('button', { name: 'RAD' }));
    expect(screen.getByTestId('angle-mode-indicator')).toHaveTextContent('RAD');

    await user.click(screen.getByRole('button', { name: 'Scientific' }));
    expect(screen.queryByRole('button', { name: 'RAD' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Scientific' }));
    expect(screen.getByRole('button', { name: 'RAD' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Cosine' }));
    await user.click(screen.getByRole('button', { name: 'Pi constant' }));
    await user.click(screen.getByRole('button', { name: 'Right parenthesis' }));
    await user.click(screen.getByRole('button', { name: 'Evaluate expression' }));

    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('-1');
    });

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body).toEqual({ expression: 'cos(pi)', angleMode: 'RAD' });
  });

  it('validates empty input without making an API request', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, 'fetch');

    render(<Calculator />);

    await user.click(screen.getByRole('button', { name: 'Evaluate expression' }));

    expect(screen.getByRole('alert')).toHaveTextContent(/enter an expression/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('closes open parentheses before evaluating', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockJsonResponse({ expression: '1/(9)', result: 1 / 9, angleMode: 'DEG' }),
    );

    render(<Calculator />);

    const input = screen.getByLabelText('Mathematical expression');
    await user.type(input, '1/(9{Enter}');

    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('0.111111111111');
    });
    expect(input).toHaveValue('1/(9)');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    const [, request] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(request.body))).toEqual({
      expression: '1/(9)',
      angleMode: 'DEG',
    });
  });

  it('evaluates a finished expression without pressing equals', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockJsonResponse({ expression: '3^2', result: 9, angleMode: 'DEG' }),
    );

    render(<Calculator />);

    const input = screen.getByLabelText('Mathematical expression');
    await user.type(input, '3^2');

    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('9');
    });
    expect(screen.getByTestId('last-operation')).toHaveValue('3^2');
    expect(screen.getByTestId('calculator-result')).toHaveTextContent('= 9');
    expect(input).toHaveValue('3^2');
    expect(input).toBeVisible();
    expect(screen.getByRole('button', { name: /3\^2/i })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, request] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(request.body))).toEqual({
      expression: '3^2',
      angleMode: 'DEG',
    });
  });

  it('shows the operation above the result only after a math operation succeeds', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(mockJsonResponse({ expression: '5', result: 5, angleMode: 'DEG' }))
      .mockResolvedValueOnce(mockJsonResponse({ expression: '3+3', result: 6, angleMode: 'DEG' }));

    render(<Calculator />);

    const input = screen.getByLabelText('Mathematical expression');
    await user.type(input, '5');

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(input).toHaveValue('5');
    expect(screen.queryByTestId('last-operation')).not.toBeInTheDocument();
    expect(screen.getByTestId('calculator-result')).toBeEmptyDOMElement();

    await user.clear(input);
    await user.type(input, '3+3');

    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('= 6');
    });
    expect(screen.getByTestId('last-operation')).toHaveValue('3+3');
    expect(input).toBeVisible();
  });

  it('keeps a longer expression visible and shows its result underneath', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const body = JSON.parse(String((init as RequestInit).body)) as { expression: string };
      const results: Record<string, number> = {
        '5+6': 11,
        '5+6-8': 3,
        '5+6-8/2': 7,
      };
      return mockJsonResponse({
        expression: body.expression,
        result: results[body.expression] ?? 0,
        angleMode: 'DEG',
      });
    });

    render(<Calculator />);

    const input = screen.getByLabelText('Mathematical expression');
    await user.type(input, '5+6-8/2');

    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('= 7');
    });
    expect(input).toHaveValue('5+6-8/2');
    expect(input).toBeVisible();
  });

  it('moves a leading factorial after the number and shows a warning', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockJsonResponse({ expression: '10!', result: 3628800, angleMode: 'DEG' }),
    );

    render(<Calculator />);

    const input = screen.getByLabelText('Mathematical expression');
    await user.type(input, '!10');

    await waitFor(() => {
      expect(input).toHaveValue('10!');
    });
    expect(screen.getByTestId('calculator-warning')).toHaveTextContent(
      'Factorial is written after the number. Changed !10 to 10!.',
    );
    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('3628800');
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('does not request an evaluation while the expression is unfinished', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, 'fetch');

    render(<Calculator />);

    await user.type(screen.getByLabelText('Mathematical expression'), '3^');
    await new Promise((resolve) => setTimeout(resolve, 500));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('displays API errors while preserving expression for editing', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockJsonResponse(
        {
          error: {
            code: 'DIVISION_BY_ZERO',
            message: 'division by zero',
            position: 2,
          },
        },
        422,
      ),
    );

    render(<Calculator />);

    const input = screen.getByLabelText('Mathematical expression');
    await user.type(input, '5/0{Enter}');

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Cannot divide by zero');
    });
    expect(input).toHaveValue('5/0');
  });

  it('records history items, allows reusing them, and supports clearing history', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        mockJsonResponse({ expression: '2+3', result: 5, angleMode: 'DEG' }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse({ expression: 'cos(pi)', result: -1, angleMode: 'RAD' }),
      );

    render(<Calculator />);

    const input = screen.getByLabelText('Mathematical expression');
    await user.type(input, '2+3{Enter}');
    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('5');
    });
    expect(screen.getByRole('button', { name: /2\+3/i })).not.toHaveTextContent('DEG');

    await user.click(screen.getByRole('button', { name: 'Scientific' }));
    await user.click(screen.getByRole('button', { name: 'RAD' }));
    await user.clear(input);
    await user.type(input, 'cos(pi){Enter}');
    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('-1');
    });
    expect(screen.getByRole('button', { name: /cos\(pi\)/i })).toHaveTextContent('RAD');

    // Click first calculation in history to restore it and its DEG mode
    await user.click(screen.getByRole('button', { name: /2\+3/i }));
    expect(input).toHaveValue('2+3');
    expect(screen.getByTestId('calculator-result')).toHaveTextContent('5');
    expect(screen.getByTestId('angle-mode-indicator')).toHaveTextContent('DEG');

    // Clear history
    await user.click(screen.getByRole('button', { name: /^clear$/i }));
    expect(screen.getByText(/no calculations yet/i)).toBeInTheDocument();
  });

  it('supports memory operations MC, MR, M+, M-', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        mockJsonResponse({ expression: '10', result: 10, angleMode: 'DEG' }),
      )
      .mockResolvedValueOnce(
        mockJsonResponse({ expression: '3', result: 3, angleMode: 'DEG' }),
      );

    render(<Calculator />);

    const mcBtn = screen.getByRole('button', { name: 'Memory clear' });
    const mrBtn = screen.getByRole('button', { name: 'Memory recall' });
    expect(mcBtn).toBeDisabled();
    expect(mrBtn).toBeDisabled();

    const input = screen.getByLabelText('Mathematical expression');
    await user.type(input, '10');
    await user.click(screen.getByRole('button', { name: 'Memory add' }));

    await waitFor(() => {
      expect(screen.getByTestId('memory-indicator')).toHaveTextContent('M: 10');
    });

    await user.clear(input);
    await user.type(input, '3');
    await user.click(screen.getByRole('button', { name: 'Memory subtract' }));

    await waitFor(() => {
      expect(screen.getByTestId('memory-indicator')).toHaveTextContent('M: 7');
    });

    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    await user.click(mrBtn);
    expect(input).toHaveValue('7');

    await user.click(mcBtn);
    expect(screen.queryByTestId('memory-indicator')).not.toBeInTheDocument();
    expect(mcBtn).toBeDisabled();
  });

  it('supports DEL, AC, toggle sign, and global keyboard shortcuts', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockJsonResponse({ expression: '12+3', result: 15, angleMode: 'DEG' }),
    );

    render(<Calculator />);
    const input = screen.getByLabelText('Mathematical expression');

    // Type via global keyboard listener without focusing the input
    await user.keyboard('12+34{Backspace}{Enter}');
    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('15');
    });
    expect(input).toHaveValue('12+3');

    await user.click(screen.getByRole('button', { name: 'Toggle sign' }));
    expect(input).toHaveValue('-(12+3)');

    await user.click(screen.getByRole('button', { name: 'Delete last character' }));
    expect(input).toHaveValue('-(12+3');

    await user.keyboard('{Escape}');
    expect(input).toHaveValue('');
    expect(screen.getByTestId('calculator-result')).toBeEmptyDOMElement();
  });

  it('does not show a loading label and prevents duplicate requests', async () => {
    const user = userEvent.setup();
    let resolveFetch: ((value: Response) => void) | undefined;
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );

    render(<Calculator />);
    const input = screen.getByLabelText('Mathematical expression');
    await user.type(input, '5!');

    const evalBtn = screen.getByRole('button', { name: 'Evaluate expression' });
    await user.click(evalBtn);

    expect(screen.queryByText(/evaluating/i)).not.toBeInTheDocument();
    expect(evalBtn).toBeDisabled();

    // Pressing Enter while the exact same request is in flight does not fire a second fetch
    await user.type(input, '{Enter}');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolveFetch?.(
      mockJsonResponse({ expression: '5!', result: 120, angleMode: 'DEG' }),
    );

    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('120');
    });
    expect(evalBtn).toBeEnabled();
  });

  it('keeps an unfinished operation on the lower line in white', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, 'fetch');

    render(<Calculator />);

    const input = screen.getByLabelText('Mathematical expression');
    await user.type(input, '6+');
    await new Promise((resolve) => setTimeout(resolve, 250));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(input).toHaveValue('6+');
    expect(input.className).toContain('row-start-2');
    expect(input.className).toContain('text-slate-50');
    expect(screen.queryByTestId('last-operation')).not.toBeInTheDocument();
  });

  it('moves a finished operation up in gray and shows the result below', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockJsonResponse({ expression: '6+5', result: 11, angleMode: 'DEG' }),
    );

    render(<Calculator />);

    const input = screen.getByLabelText('Mathematical expression');
    await user.type(input, '6+5');

    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('= 11');
    });
    expect(input).toHaveValue('6+5');
    expect(input.className).toContain('row-start-1');
    expect(input.className).toContain('text-slate-400');
    expect(screen.getByTestId('calculator-result').className).toContain('text-slate-50');
  });

  it('shows 0.5 when sine comes back a hair under one half', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockJsonResponse({ expression: 'sin(30)', result: 0.49999999999999994, angleMode: 'DEG' }),
    );

    render(<Calculator />);

    await user.type(screen.getByLabelText('Mathematical expression'), 'sin(30)');

    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('= 0.5');
    });
  });

  it('previews an unclosed square root and writes the closing parenthesis on equals', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      mockJsonResponse({ expression: 'sqrt(16)', result: 4, angleMode: 'DEG' }),
    );

    render(<Calculator />);

    const input = screen.getByLabelText('Mathematical expression');
    await user.type(input, 'sqrt(16');

    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('= 4');
    });
    expect(input).toHaveValue('sqrt(16');
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
      expression: 'sqrt(16)',
      angleMode: 'DEG',
    });

    await user.type(input, '{Enter}');

    await waitFor(() => {
      expect(input).toHaveValue('sqrt(16)');
    });
    expect(screen.getByRole('button', { name: /sqrt\(16\)/i })).toBeInTheDocument();
  });

  it('squares the current number from the square key', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const body = JSON.parse(String((init as RequestInit).body)) as { expression: string };
      const result = body.expression === '9^2' ? 81 : 9;
      return mockJsonResponse({ expression: body.expression, result, angleMode: 'DEG' });
    });

    render(<Calculator />);

    await user.click(screen.getByRole('button', { name: '9' }));
    await user.click(screen.getByRole('button', { name: 'Square' }));

    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('= 81');
    });
    expect(screen.getByLabelText('Mathematical expression')).toHaveValue('9^2');
  });

  it('saves a live result in history without a second copy on equals', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      mockJsonResponse({ expression: '2+2', result: 4, angleMode: 'DEG' }),
    );

    render(<Calculator />);

    const input = screen.getByLabelText('Mathematical expression');
    await user.type(input, '2+2');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /2\+2/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Evaluate expression' }));

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: /2\+2/i })).toHaveLength(1);
    });
  });

  it('applies square root and reciprocal to the number on screen', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const body = JSON.parse(String((init as RequestInit).body)) as { expression: string };
      const results: Record<string, number> = {
        '9': 9,
        'sqrt(9)': 3,
        '1/(9)': 1 / 9,
      };
      return mockJsonResponse({
        expression: body.expression,
        result: results[body.expression] ?? 0,
        angleMode: 'DEG',
      });
    });

    render(<Calculator />);

    await user.click(screen.getByRole('button', { name: '9' }));
    await user.click(screen.getByRole('button', { name: 'Square root' }));

    await waitFor(() => {
      expect(screen.getByLabelText('Mathematical expression')).toHaveValue('sqrt(9)');
    });
    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('= 3');
    });

    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    await user.click(screen.getByRole('button', { name: '9' }));
    await user.click(screen.getByRole('button', { name: 'Reciprocal' }));

    expect(screen.getByLabelText('Mathematical expression')).toHaveValue('1/(9)');
  });

  it('starts a new number when a digit follows a finished percent', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const body = JSON.parse(String((init as RequestInit).body)) as { expression: string };
      return mockJsonResponse({
        expression: body.expression,
        result: body.expression === '50%' ? 0.5 : 7,
        angleMode: 'DEG',
      });
    });

    render(<Calculator />);

    await user.click(screen.getByRole('button', { name: '5' }));
    await user.click(screen.getByRole('button', { name: '0' }));
    await user.click(screen.getByRole('button', { name: 'Percentage' }));
    await user.click(screen.getByRole('button', { name: '7' }));

    expect(screen.getByLabelText('Mathematical expression')).toHaveValue('7');
  });

  it('shows the value of pi and inserts a multiply before a recalled memory', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const body = JSON.parse(String((init as RequestInit).body)) as { expression: string };
      const result = body.expression === 'pi' ? 3.141592653589793 : 4;
      return mockJsonResponse({ expression: body.expression, result, angleMode: 'DEG' });
    });

    render(<Calculator />);

    await user.click(screen.getByRole('button', { name: 'Scientific' }));
    await user.click(screen.getByRole('button', { name: 'Pi constant' }));

    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('= 3.14159265359');
    });
    expect(screen.getByLabelText('Mathematical expression').className).toContain('text-slate-400');

    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    await user.click(screen.getByRole('button', { name: '4' }));
    await user.click(screen.getByRole('button', { name: 'Memory add' }));
    await waitFor(() => {
      expect(screen.getByTestId('memory-indicator')).toHaveTextContent('M: 4');
    });
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    await user.click(screen.getByRole('button', { name: '2' }));
    await user.click(screen.getByRole('button', { name: 'Memory recall' }));

    expect(screen.getByLabelText('Mathematical expression')).toHaveValue('2*4');
  });

  it('sends the new angle mode when the same expression is still on screen', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const body = JSON.parse(String((init as RequestInit).body)) as {
        expression: string;
        angleMode: string;
      };
      const result = body.angleMode === 'RAD' ? -0.988 : 0.5;
      return mockJsonResponse({
        expression: body.expression,
        result,
        angleMode: body.angleMode,
      });
    });

    render(<Calculator />);

    const input = screen.getByLabelText('Mathematical expression');
    await user.type(input, 'sin(30)');

    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('= 0.5');
    });

    await user.click(screen.getByRole('button', { name: 'Scientific' }));
    await user.click(screen.getByRole('button', { name: 'RAD' }));

    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('= -0.988');
    });
    const lastCall = fetchMock.mock.calls.at(-1);
    expect(JSON.parse(String(lastCall?.[1]?.body))).toEqual({
      expression: 'sin(30)',
      angleMode: 'RAD',
    });
  });

  it('shows a connection error when the server cannot be reached', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));

    render(<Calculator />);

    await user.type(screen.getByLabelText('Mathematical expression'), '1+1');

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Unable to reach the calculator server. Please check your connection.',
      );
    });
  });

  it('keeps the expression and explains tangent, factorial, overflow, and a missing multiply', async () => {
    const user = userEvent.setup();
    const failures = [
      {
        expression: 'tan(90)',
        code: 'TRIG_SINGULARITY',
        message: 'tan(90 deg) is undefined (asymptote)',
        shown: 'Tangent is undefined for this angle',
      },
      {
        expression: '2.5!',
        code: 'DOMAIN_ERROR',
        message: 'factorial requires a non-negative integer',
        shown: 'Factorial requires a non-negative integer',
      },
      {
        expression: '171!',
        code: 'OVERFLOW',
        message: 'factorial input exceeds maximum supported value of 170',
        shown: 'Result is too large',
      },
      {
        expression: 'sqrt(-1)',
        code: 'DOMAIN_ERROR',
        message: 'square root of a negative number is undefined in real numbers',
        shown: 'Square root of a negative number is undefined in real numbers',
      },
      {
        expression: '2(3)',
        code: 'SYNTAX_ERROR',
        message: 'unexpected token "("; explicit \'*\' operator required for multiplication',
        shown: 'Unexpected token "("; explicit \'*\' operator required for multiplication',
      },
    ];

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const body = JSON.parse(String((init as RequestInit).body)) as { expression: string };
      const failure = failures.find((item) => item.expression === body.expression);
      if (!failure) {
        return mockJsonResponse({ expression: body.expression, result: 0, angleMode: 'DEG' });
      }
      return mockJsonResponse(
        { error: { code: failure.code, message: failure.message } },
        422,
      );
    });

    render(<Calculator />);

    const input = screen.getByLabelText('Mathematical expression');
    for (const failure of failures) {
      await user.clear(input);
      await user.type(input, failure.expression);
      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(failure.shown);
      });
      expect(input).toHaveValue(failure.expression);
      expect(screen.getByTestId('calculator-result')).toBeEmptyDOMElement();
    }

    expect(fetchMock).toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(input).toHaveValue('');
  });

  it('evaluates 0! as 1', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockJsonResponse({ expression: '0!', result: 1, angleMode: 'DEG' }),
    );

    render(<Calculator />);

    await user.type(screen.getByLabelText('Mathematical expression'), '0!');

    await waitFor(() => {
      expect(screen.getByTestId('calculator-result')).toHaveTextContent('= 1');
    });
  });
});
