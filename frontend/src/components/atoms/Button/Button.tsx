import type { KeyCategory } from '../../../types/calculator';

interface ButtonProps {
  label: string;
  ariaLabel: string;
  category: KeyCategory;
  disabled?: boolean;
  onClick: () => void;
}

function classNameFor(category: KeyCategory): string {
  const base =
    'flex h-full min-h-0 w-full items-center justify-center rounded-xl font-medium transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 disabled:cursor-not-allowed disabled:opacity-50';

  switch (category) {
    case 'scientific':
      return `${base} bg-slate-800/80 text-sm text-slate-200 ring-1 ring-inset ring-slate-700/70 hover:bg-slate-700/80`;
    case 'constant':
      return `${base} bg-slate-800/50 text-sm text-indigo-200 ring-1 ring-inset ring-indigo-500/25 hover:bg-indigo-500/20`;
    case 'digit':
      return `${base} bg-slate-800 text-lg font-semibold text-slate-50 ring-1 ring-inset ring-slate-700/60 hover:bg-slate-700`;
    case 'operator':
      return `${base} bg-indigo-500/15 text-lg font-semibold text-indigo-200 ring-1 ring-inset ring-indigo-500/30 hover:bg-indigo-500/25`;
    case 'action':
      return `${base} bg-slate-800/90 text-sm font-semibold text-amber-200 ring-1 ring-inset ring-slate-700 hover:bg-slate-700`;
    case 'equals':
      return `${base} bg-indigo-500 text-xl font-bold text-white shadow-md shadow-indigo-500/25 hover:bg-indigo-400`;
  }
}

export function Button({ label, ariaLabel, category, disabled = false, onClick }: ButtonProps) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      className={classNameFor(category)}
    >
      {label}
    </button>
  );
}
