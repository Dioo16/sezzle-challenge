import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

describe('Button', () => {
  it('calls onClick when pressed', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button label="7" ariaLabel="7" category="digit" onClick={onClick} />);

    await user.click(screen.getByRole('button', { name: '7' }));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it('does not call onClick while disabled', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button label="=" ariaLabel="Evaluate expression" category="equals" disabled onClick={onClick} />,
    );

    const button = screen.getByRole('button', { name: 'Evaluate expression' });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('uses the category style', () => {
    render(<Button label="+" ariaLabel="Add" category="operator" onClick={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Add' })).toHaveClass('text-indigo-200');
  });
});
