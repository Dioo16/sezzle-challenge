import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { HistoryItem } from '../../../types/calculator';
import { HistoryPanel } from './HistoryPanel';

const item: HistoryItem = {
  id: '1',
  expression: '2+2',
  result: 4,
  angleMode: 'DEG',
  scientific: false,
  timestamp: 1,
};

describe('HistoryPanel', () => {
  it('shows the empty state', () => {
    render(<HistoryPanel items={[]} onSelect={vi.fn()} onClear={vi.fn()} />);

    expect(screen.getByText(/no calculations yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
  });

  it('reuses an entry and clears the list', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onClear = vi.fn();
    render(<HistoryPanel items={[item]} onSelect={onSelect} onClear={onClear} />);

    expect(screen.queryByText('DEG')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /2\+2/i }));
    expect(onSelect).toHaveBeenCalledWith(item);

    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onClear).toHaveBeenCalledOnce();
  });

  it('shows the angle mode only for a scientific entry', () => {
    render(
      <HistoryPanel
        items={[{ ...item, expression: 'sin(30)', scientific: true }]}
        onSelect={vi.fn()}
        onClear={vi.fn()}
      />,
    );

    expect(screen.getByText('DEG')).toBeInTheDocument();
  });
});
