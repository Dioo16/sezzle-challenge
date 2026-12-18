import type { ChangeEvent, KeyboardEvent } from 'react';
import type { AngleMode } from '../../../types/calculator';
import { formatResult, isMathOperation, isNamedConstant } from '../../../utils/format';

interface DisplayProps {
  expression: string;
  result: number | null;
  angleMode: AngleMode;
  showAngleMode: boolean;
  memory: number | null;
  error: string | null;
  warning: string | null;
  expressionSettled: boolean;
  onExpressionChange: (value: string) => void;
  onEvaluate: () => void;
}

export function Display({
  expression,
  result,
  angleMode,
  showAngleMode,
  memory,
  error,
  warning,
  expressionSettled,
  onExpressionChange,
  onEvaluate,
}: DisplayProps) {
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    onExpressionChange(e.target.value);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onEvaluate();
    }
  };

  const finished =
    expressionSettled &&
    result !== null &&
    (isMathOperation(expression) || isNamedConstant(expression));

  return (
    <section
      aria-label="Calculator display"
      className="shrink-0 rounded-2xl border border-slate-800 bg-slate-950/90 px-4 pt-3 pb-5 shadow-inner"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
        <div className="flex items-center gap-2">
          {showAngleMode && (
            <span
              data-testid="angle-mode-indicator"
              className="rounded-md bg-indigo-500/15 px-2 py-0.5 font-mono tracking-wider text-indigo-300 ring-1 ring-inset ring-indigo-500/30"
            >
              {angleMode}
            </span>
          )}
          {memory !== null && (
            <span
              data-testid="memory-indicator"
              className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-emerald-300 ring-1 ring-inset ring-emerald-500/30"
            >
              M: {formatResult(memory)}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-rows-2 gap-2">
        <label htmlFor="expression-input" className="sr-only">
          Mathematical expression
        </label>
        <input
          id="expression-input"
          type="text"
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          aria-label="Mathematical expression"
          data-testid={finished ? 'last-operation' : undefined}
          placeholder={expression.trim() === '' ? '0' : ''}
          value={expression}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          className={`h-10 w-full bg-transparent text-right font-mono text-3xl font-semibold tracking-tight focus:outline-none ${
            finished
              ? 'row-start-1 text-slate-400'
              : 'row-start-2 text-slate-50 placeholder:text-slate-50'
          }`}
        />

        <div
          data-testid="calculator-result"
          aria-live="polite"
          className={`h-10 truncate text-right font-mono text-3xl font-semibold tracking-tight text-slate-50 ${
            finished ? 'row-start-2' : 'row-start-1'
          }`}
        >
          {finished && result !== null ? `= ${formatResult(result)}` : ''}
        </div>
      </div>

      {warning && (
        <div
          role="status"
          data-testid="calculator-warning"
          className="mt-3 rounded-xl border border-yellow-300 bg-yellow-300 px-3 py-2 text-xs font-medium text-slate-950 sm:text-sm"
        >
          {warning}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 sm:text-sm"
        >
          {error}
        </div>
      )}
    </section>
  );
}
