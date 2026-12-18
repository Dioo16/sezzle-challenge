import type { HistoryItem } from '../../../types/calculator';
import { formatResult } from '../../../utils/format';

interface HistoryPanelProps {
  items: HistoryItem[];
  onSelect: (item: HistoryItem) => void;
  onClear: () => void;
}

export function HistoryPanel({ items, onSelect, onClear }: HistoryPanelProps) {
  return (
    <aside
      aria-label="Calculation history"
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/70 p-4 shadow-xl backdrop-blur"
    >
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold tracking-wide text-slate-100">History</h2>
          <p className="text-xs text-slate-400">Click an entry to reuse it</p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="rounded-lg border border-slate-700/80 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200"
          >
            Clear
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 px-4 py-6 text-center">
          <p className="text-sm font-medium text-slate-400">No calculations yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Evaluated expressions will appear here.
          </p>
        </div>
      ) : (
        <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onSelect(item)}
                className="w-full rounded-2xl border border-slate-800/90 bg-slate-950/70 p-3 text-left transition hover:border-indigo-500/40 hover:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-xs text-slate-400">
                    {item.expression}
                  </span>
                  {item.scientific && (
                    <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                      {item.angleMode}
                    </span>
                  )}
                </div>
                <div className="mt-1 truncate font-mono text-base font-semibold text-slate-100">
                  = {formatResult(item.result)}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
