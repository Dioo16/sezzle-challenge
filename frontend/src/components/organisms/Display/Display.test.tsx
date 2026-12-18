import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Display } from './Display';

const baseProps = {
  expression: '',
  result: null,
  angleMode: 'DEG' as const,
  showAngleMode: false,
  memory: null,
  error: null,
  warning: null,
  expressionSettled: false,
  onExpressionChange: vi.fn(),
  onEvaluate: vi.fn(),
};

describe('Display', () => {
  it('keeps an unfinished expression on the lower line', () => {
    render(<Display {...baseProps} expression="6+" />);

    const input = screen.getByLabelText('Mathematical expression');
    expect(input).toHaveClass('row-start-2', 'text-slate-50');
    expect(screen.getByTestId('calculator-result')).toBeEmptyDOMElement();
    expect(screen.queryByTestId('angle-mode-indicator')).not.toBeInTheDocument();
  });

  it('moves a finished operation up and shows the result below', () => {
    render(
      <Display {...baseProps} expression="6+5" result={11} expressionSettled showAngleMode />,
    );

    const input = screen.getByLabelText('Mathematical expression');
    expect(input).toHaveClass('row-start-1', 'text-slate-400');
    expect(screen.getByTestId('calculator-result')).toHaveTextContent('= 11');
    expect(screen.getByTestId('angle-mode-indicator')).toHaveTextContent('DEG');
  });

  it('shows the warning and the error', () => {
    render(
      <Display
        {...baseProps}
        warning="Factorial is written after the number."
        error="Cannot divide by zero"
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Factorial is written after the number.');
    expect(screen.getByRole('alert')).toHaveTextContent('Cannot divide by zero');
  });

  it('evaluates when Enter is pressed', async () => {
    const user = userEvent.setup();
    const onEvaluate = vi.fn();
    render(<Display {...baseProps} expression="2+2" onEvaluate={onEvaluate} />);

    await user.click(screen.getByLabelText('Mathematical expression'));
    await user.keyboard('{Enter}');

    expect(onEvaluate).toHaveBeenCalledOnce();
  });
});
