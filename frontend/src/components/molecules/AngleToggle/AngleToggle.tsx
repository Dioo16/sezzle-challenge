import type { AngleMode } from '../../../types/calculator';

interface AngleToggleProps {
  angleMode: AngleMode;
  onAngleModeChange: (mode: AngleMode) => void;
}

export function AngleToggle({ angleMode, onAngleModeChange }: AngleToggleProps) {
  return (
    <div
      role="group"
      aria-label="Angle mode selector"
      className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1"
    >
      {(['DEG', 'RAD'] as const).map((mode) => {
        const active = angleMode === mode;
        return (
          <button
            key={mode}
            type="button"
            aria-pressed={active}
            onClick={() => onAngleModeChange(mode)}
            className={`rounded-lg px-3 py-1 font-mono text-xs font-semibold transition ${
              active ? 'bg-indigo-500 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {mode}
          </button>
        );
      })}
    </div>
  );
}
