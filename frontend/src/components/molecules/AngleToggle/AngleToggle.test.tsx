import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AngleToggle } from './AngleToggle';

describe('AngleToggle', () => {
  it('marks the active mode and reports the other mode', async () => {
    const user = userEvent.setup();
    const onAngleModeChange = vi.fn();
    render(<AngleToggle angleMode="DEG" onAngleModeChange={onAngleModeChange} />);

    expect(screen.getByRole('button', { name: 'DEG' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'RAD' })).toHaveAttribute('aria-pressed', 'false');

    await user.click(screen.getByRole('button', { name: 'RAD' }));

    expect(onAngleModeChange).toHaveBeenCalledWith('RAD');
  });
});
