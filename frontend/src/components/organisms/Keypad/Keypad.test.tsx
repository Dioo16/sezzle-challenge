import type { ComponentProps } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Keypad } from './Keypad';

function renderKeypad(overrides: Partial<ComponentProps<typeof Keypad>> = {}) {
  const props = {
    angleMode: 'DEG' as const,
    scientificOpen: false,
    hasMemory: false,
    isLoading: false,
    onScientificOpenChange: vi.fn(),
    onAngleModeChange: vi.fn(),
    onInsert: vi.fn(),
    onClear: vi.fn(),
    onDelete: vi.fn(),
    onToggleSign: vi.fn(),
    onEvaluate: vi.fn(),
    onMemoryClear: vi.fn(),
    onMemoryRecall: vi.fn(),
    onMemoryAdd: vi.fn(),
    onMemorySubtract: vi.fn(),
    ...overrides,
  };
  render(<Keypad {...props} />);
  return props;
}

describe('Keypad', () => {
  it('inserts a digit and hides scientific keys until Scientific is open', async () => {
    const user = userEvent.setup();
    const props = renderKeypad();

    expect(screen.queryByRole('button', { name: 'Sine' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'RAD' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '7' }));
    expect(props.onInsert).toHaveBeenCalledWith('7');

    await user.click(screen.getByRole('button', { name: 'Scientific' }));
    expect(props.onScientificOpenChange).toHaveBeenCalledWith(true);
  });

  it('shows scientific keys and the angle switch when Scientific is open', async () => {
    const user = userEvent.setup();
    const props = renderKeypad({ scientificOpen: true });

    expect(screen.getByRole('button', { name: 'Sine' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'RAD' }));
    expect(props.onAngleModeChange).toHaveBeenCalledWith('RAD');

    await user.click(screen.getByRole('button', { name: 'Sine' }));
    expect(props.onInsert).toHaveBeenCalledWith('sin(');
  });

  it('disables equals while a request is in flight', () => {
    renderKeypad({ isLoading: true });

    expect(screen.getByRole('button', { name: 'Evaluate expression' })).toBeDisabled();
  });
});
