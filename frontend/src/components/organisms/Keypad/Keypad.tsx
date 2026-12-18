import { Button } from '../../atoms/Button/Button';
import { AngleToggle } from '../../molecules/AngleToggle/AngleToggle';
import type { AngleMode, KeypadButton } from '../../../types/calculator';

interface KeypadProps {
  angleMode: AngleMode;
  scientificOpen: boolean;
  hasMemory: boolean;
  isLoading: boolean;
  onScientificOpenChange: (open: boolean) => void;
  onAngleModeChange: (mode: AngleMode) => void;
  onInsert: (value: string) => void;
  onClear: () => void;
  onDelete: () => void;
  onToggleSign: () => void;
  onEvaluate: () => void;
  onMemoryClear: () => void;
  onMemoryRecall: () => void;
  onMemoryAdd: () => void;
  onMemorySubtract: () => void;
}

const SCIENTIFIC_KEYS: KeypadButton[] = [
  { label: 'sin', ariaLabel: 'Sine', value: 'sin(', category: 'scientific', action: 'insert' },
  { label: 'cos', ariaLabel: 'Cosine', value: 'cos(', category: 'scientific', action: 'insert' },
  { label: 'tan', ariaLabel: 'Tangent', value: 'tan(', category: 'scientific', action: 'insert' },
  { label: 'asin', ariaLabel: 'Arcsine', value: 'asin(', category: 'scientific', action: 'insert' },
  { label: 'acos', ariaLabel: 'Arccosine', value: 'acos(', category: 'scientific', action: 'insert' },
  { label: 'atan', ariaLabel: 'Arctangent', value: 'atan(', category: 'scientific', action: 'insert' },
  { label: 'log', ariaLabel: 'Logarithm base 10', value: 'log(', category: 'scientific', action: 'insert' },
  { label: 'ln', ariaLabel: 'Natural logarithm', value: 'ln(', category: 'scientific', action: 'insert' },
  { label: 'log₂', ariaLabel: 'Logarithm base 2', value: 'log2(', category: 'scientific', action: 'insert' },
  { label: 'eˣ', ariaLabel: 'Exponential', value: 'exp(', category: 'scientific', action: 'insert' },
  { label: 'x³', ariaLabel: 'Cube', value: '^3', category: 'scientific', action: 'insert' },
  { label: 'xʸ', ariaLabel: 'Power', value: '^', category: 'scientific', action: 'insert' },
  { label: '∛x', ariaLabel: 'Cube root', value: 'cbrt(', category: 'scientific', action: 'insert' },
  { label: 'ⁿ√x', ariaLabel: 'Nth root', value: 'nthroot(', category: 'scientific', action: 'insert' },
  { label: 'x!', ariaLabel: 'Factorial', value: '!', category: 'scientific', action: 'insert' },
  { label: '|x|', ariaLabel: 'Absolute value', value: 'abs(', category: 'scientific', action: 'insert' },
  { label: ',', ariaLabel: 'Argument separator comma', value: ', ', category: 'scientific', action: 'insert' },
  { label: 'π', ariaLabel: 'Pi constant', value: 'pi', category: 'constant', action: 'insert' },
  { label: 'e', ariaLabel: 'Euler number constant', value: 'e', category: 'constant', action: 'insert' },
  { label: 'τ', ariaLabel: 'Tau constant', value: 'tau', category: 'constant', action: 'insert' },
];

const UTILITY_KEYS: KeypadButton[] = [
  { label: '%', ariaLabel: 'Percentage', value: '%', category: 'operator', action: 'insert' },
  { label: '(', ariaLabel: 'Left parenthesis', value: '(', category: 'operator', action: 'insert' },
  { label: ')', ariaLabel: 'Right parenthesis', value: ')', category: 'operator', action: 'insert' },
  { label: 'AC', ariaLabel: 'Clear all', value: '', category: 'action', action: 'clear' },
  { label: 'DEL', ariaLabel: 'Delete last character', value: '', category: 'action', action: 'delete' },
];

const BASIC_KEYS: KeypadButton[] = [
  { label: '1/x', ariaLabel: 'Reciprocal', value: '1/(', category: 'operator', action: 'insert' },
  { label: 'x²', ariaLabel: 'Square', value: '^2', category: 'operator', action: 'insert' },
  { label: '√x', ariaLabel: 'Square root', value: 'sqrt(', category: 'operator', action: 'insert' },
  { label: '÷', ariaLabel: 'Divide', value: '/', category: 'operator', action: 'insert' },

  { label: '7', ariaLabel: '7', value: '7', category: 'digit', action: 'insert' },
  { label: '8', ariaLabel: '8', value: '8', category: 'digit', action: 'insert' },
  { label: '9', ariaLabel: '9', value: '9', category: 'digit', action: 'insert' },
  { label: '×', ariaLabel: 'Multiply', value: '*', category: 'operator', action: 'insert' },

  { label: '4', ariaLabel: '4', value: '4', category: 'digit', action: 'insert' },
  { label: '5', ariaLabel: '5', value: '5', category: 'digit', action: 'insert' },
  { label: '6', ariaLabel: '6', value: '6', category: 'digit', action: 'insert' },
  { label: '−', ariaLabel: 'Subtract', value: '-', category: 'operator', action: 'insert' },

  { label: '1', ariaLabel: '1', value: '1', category: 'digit', action: 'insert' },
  { label: '2', ariaLabel: '2', value: '2', category: 'digit', action: 'insert' },
  { label: '3', ariaLabel: '3', value: '3', category: 'digit', action: 'insert' },
  { label: '+', ariaLabel: 'Add', value: '+', category: 'operator', action: 'insert' },

  { label: '+/−', ariaLabel: 'Toggle sign', value: '', category: 'action', action: 'toggleSign' },
  { label: '0', ariaLabel: '0', value: '0', category: 'digit', action: 'insert' },
  { label: '.', ariaLabel: 'Decimal point', value: '.', category: 'digit', action: 'insert' },
  { label: '=', ariaLabel: 'Evaluate expression', value: '', category: 'equals', action: 'evaluate' },
];

export function Keypad({
  angleMode,
  scientificOpen,
  hasMemory,
  isLoading,
  onScientificOpenChange,
  onAngleModeChange,
  onInsert,
  onClear,
  onDelete,
  onToggleSign,
  onEvaluate,
  onMemoryClear,
  onMemoryRecall,
  onMemoryAdd,
  onMemorySubtract,
}: KeypadProps) {
  const handleKeyPress = (key: KeypadButton) => {
    switch (key.action) {
      case 'insert':
        onInsert(key.value);
        break;
      case 'clear':
        onClear();
        break;
      case 'delete':
        onDelete();
        break;
      case 'toggleSign':
        onToggleSign();
        break;
      case 'evaluate':
        onEvaluate();
        break;
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={scientificOpen}
            onClick={() => onScientificOpenChange(!scientificOpen)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              scientificOpen
                ? 'bg-indigo-500 text-white'
                : 'bg-slate-950 text-slate-300 ring-1 ring-inset ring-slate-800 hover:text-slate-100'
            }`}
          >
            Scientific
          </button>
          {scientificOpen && (
            <AngleToggle angleMode={angleMode} onAngleModeChange={onAngleModeChange} />
          )}
        </div>

        <div role="group" aria-label="Memory controls" className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onMemoryClear}
            disabled={!hasMemory}
            aria-label="Memory clear"
            className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 font-mono text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            MC
          </button>
          <button
            type="button"
            onClick={onMemoryRecall}
            disabled={!hasMemory}
            aria-label="Memory recall"
            className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 font-mono text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            MR
          </button>
          <button
            type="button"
            onClick={onMemoryAdd}
            disabled={isLoading}
            aria-label="Memory add"
            className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 font-mono text-xs font-medium text-emerald-300 transition hover:border-emerald-500/40 hover:bg-emerald-500/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            M+
          </button>
          <button
            type="button"
            onClick={onMemorySubtract}
            disabled={isLoading}
            aria-label="Memory subtract"
            className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 font-mono text-xs font-medium text-rose-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            M−
          </button>
        </div>
      </div>

      <div role="group" aria-label="Utility keypad" className="grid h-9 shrink-0 grid-cols-5 gap-1.5">
        {UTILITY_KEYS.map((key) => (
          <Button
            key={key.ariaLabel}
            label={key.label}
            ariaLabel={key.ariaLabel}
            category={key.category}
            onClick={() => handleKeyPress(key)}
          />
        ))}
      </div>

      <div
        className={`grid min-h-0 flex-1 gap-1.5 ${scientificOpen ? 'grid-cols-2' : 'grid-cols-1'}`}
      >
        {scientificOpen && (
          <div
            role="group"
            aria-label="Scientific functions"
            className="grid h-full min-h-0 grid-cols-4 grid-rows-5 gap-1.5"
          >
            {SCIENTIFIC_KEYS.map((key) => (
              <Button
                key={key.ariaLabel}
                label={key.label}
                ariaLabel={key.ariaLabel}
                category={key.category}
                onClick={() => handleKeyPress(key)}
              />
            ))}
          </div>
        )}

        <div
          role="group"
          aria-label="Basic keypad"
          className="grid h-full min-h-0 grid-cols-4 grid-rows-5 gap-1.5"
        >
          {BASIC_KEYS.map((key) => (
            <Button
              key={key.ariaLabel}
              label={key.label}
              ariaLabel={key.ariaLabel}
              category={key.category}
              disabled={key.action === 'evaluate' && isLoading}
              onClick={() => handleKeyPress(key)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
