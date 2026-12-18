import { useState } from 'react';
import { Display } from '../components/organisms/Display/Display';
import { HistoryPanel } from '../components/organisms/HistoryPanel/HistoryPanel';
import { Keypad } from '../components/organisms/Keypad/Keypad';
import { useCalculator } from '../hooks/useCalculator';
import { expressionUsesTrig } from '../utils/format';

export function Calculator() {
  const {
    expression,
    result,
    angleMode,
    memory,
    history,
    isLoading,
    error,
    warning,
    expressionSettled,
    setExpression,
    setAngleMode,
    setScientificMode,
    insertToken,
    clear,
    deleteLast,
    toggleSign,
    evaluate,
    memoryClear,
    memoryRecall,
    memoryAdd,
    memorySubtract,
    selectHistoryItem,
    clearHistory,
  } = useCalculator();
  const [scientificOpen, setScientificOpenState] = useState(false);
  const setScientificOpen = (open: boolean) => {
    setScientificMode(open);
    setScientificOpenState(open);
  };

  return (
    <main className="mx-auto flex h-dvh max-w-6xl flex-col overflow-hidden px-3 py-3 sm:px-4">
      <header className="mb-3 flex shrink-0 flex-col items-center gap-2 text-center">
        <div>
          <span className="inline-block rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-semibold tracking-wide text-indigo-300 ring-1 ring-inset ring-indigo-500/30">
            Sezzle Engineering Assessment
          </span>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-50 sm:text-2xl">
            Calculator
          </h1>
        </div>
        <p className="text-xs leading-5 text-slate-400">
          Enter evaluates · Esc clears · Explicit <code className="font-mono text-slate-300">*</code> required
        </p>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-12">
        <section
          aria-label="Scientific calculator"
          className="flex min-h-0 flex-col gap-3 overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/70 p-3 shadow-2xl backdrop-blur sm:p-4 lg:col-span-7"
        >
          <Display
            expression={expression}
            result={result}
            angleMode={angleMode}
            showAngleMode={scientificOpen || expressionUsesTrig(expression)}
            memory={memory}
            error={error}
            warning={warning}
            expressionSettled={expressionSettled}
            onExpressionChange={setExpression}
            onEvaluate={() => void evaluate()}
          />

          <Keypad
            angleMode={angleMode}
            scientificOpen={scientificOpen}
            hasMemory={memory !== null}
            onScientificOpenChange={setScientificOpen}
            isLoading={isLoading}
            onAngleModeChange={setAngleMode}
            onInsert={insertToken}
            onClear={clear}
            onDelete={deleteLast}
            onToggleSign={toggleSign}
            onEvaluate={() => void evaluate()}
            onMemoryClear={memoryClear}
            onMemoryRecall={memoryRecall}
            onMemoryAdd={() => void memoryAdd()}
            onMemorySubtract={() => void memorySubtract()}
          />
        </section>

        <div className="min-h-0 lg:col-span-5">
          <HistoryPanel
            items={history}
            onSelect={selectHistoryItem}
            onClear={clearHistory}
          />
        </div>
      </div>
    </main>
  );
}
