import { useCallback, useEffect, useRef, useState } from 'react';
import { CalculatorApiError, evaluateExpression } from '../api/service/calculatorApi';
import type { AngleMode, HistoryItem } from '../types/calculator';
import {
  closeOpenParentheses,
  expressionLooksIncomplete,
  fixPrefixOperators,
  formatCalculatorError,
  formatResult,
  insertMemoryValue,
  isMathOperation,
  isNamedConstant,
  placeToken,
  toggleExpressionSign,
} from '../utils/format';

const MAX_HISTORY_ITEMS = 50;
const PREVIEW_DELAY_MS = 100;
const DIRECT_KEY_TOKENS = new Set([
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
  '.', '+', '-', '*', '/', '^', '(', ')', '%', '!', ',',
]);

export function useCalculator() {
  const [expression, setExpressionState] = useState('');
  const [result, setResult] = useState<number | null>(null);
  const [angleMode, setAngleMode] = useState<AngleMode>('DEG');
  const [memory, setMemory] = useState<number | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [settledKey, setSettledKey] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const inFlightKeyRef = useRef<string | null>(null);
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewSeqRef = useRef(0);
  const committedKeyRef = useRef<string | null>(null);
  const evaluatedRef = useRef(false);
  const scientificModeRef = useRef(false);

  const cancelPreviewTimer = useCallback(() => {
    if (previewTimerRef.current !== null) {
      clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const remember = useCallback((expr: string, value: number, mode: AngleMode) => {
    if (!isMathOperation(expr) && !isNamedConstant(expr)) {
      return;
    }
    setHistory((prev) => {
      const latest = prev[0];
      if (
        latest &&
        latest.angleMode === mode &&
        (expr.startsWith(latest.expression) || latest.expression.startsWith(expr))
      ) {
        return [
          {
            ...latest,
            expression: expr,
            result: value,
            scientific: scientificModeRef.current,
            timestamp: Date.now(),
          },
          ...prev.slice(1),
        ];
      }
      return [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          expression: expr,
          result: value,
          angleMode: mode,
          scientific: scientificModeRef.current,
          timestamp: Date.now(),
        },
        ...prev.slice(0, MAX_HISTORY_ITEMS - 1),
      ];
    });
  }, []);

  const setScientificMode = useCallback((open: boolean) => {
    scientificModeRef.current = open;
  }, []);

  const setExpression = useCallback((value: string) => {
    evaluatedRef.current = false;
    setExpressionState(value);
    setError(null);
    setWarning(null);
  }, []);

  const insertToken = useCallback((token: string) => {
    const startFresh = evaluatedRef.current;
    evaluatedRef.current = false;
    setExpressionState((prev) => placeToken(prev, token, startFresh));
    setError(null);
    setWarning(null);
  }, []);

  const clear = useCallback(() => {
    cancelPreviewTimer();
    previewSeqRef.current += 1;
    committedKeyRef.current = null;
    evaluatedRef.current = false;
    abortRef.current?.abort();
    abortRef.current = null;
    inFlightKeyRef.current = null;
    setIsLoading(false);
    setExpressionState('');
    setResult(null);
    setSettledKey(null);
    setError(null);
    setWarning(null);
  }, [cancelPreviewTimer]);

  const deleteLast = useCallback(() => {
    evaluatedRef.current = false;
    setExpressionState((prev) => prev.slice(0, -1));
    setError(null);
    setWarning(null);
  }, []);

  const toggleSign = useCallback(() => {
    evaluatedRef.current = false;
    setExpressionState((prev) => toggleExpressionSign(prev));
    setError(null);
    setWarning(null);
  }, []);

  const evaluate = useCallback(async (options?: { recordHistory?: boolean }): Promise<number | null> => {
    const recordHistory = options?.recordHistory !== false;
    const prepared = fixPrefixOperators(closeOpenParentheses(expression.trim()));
    const trimmed = prepared.expression;
    if (trimmed === '') {
      setError('Enter an expression to evaluate.');
      return null;
    }
    if (prepared.warning) {
      setWarning(prepared.warning);
      setError(null);
    }
    if (trimmed !== expression) {
      setExpressionState(trimmed);
    }

    const requestKey = `${angleMode}:${trimmed}`;
    if (inFlightKeyRef.current === requestKey) {
      // Prevent duplicate identical requests while one is already in flight.
      return null;
    }

    cancelPreviewTimer();
    previewSeqRef.current += 1;
    committedKeyRef.current = requestKey;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    inFlightKeyRef.current = requestKey;

    setIsLoading(true);
    setError(null);

    try {
      const response = await evaluateExpression(
        { expression: trimmed, angleMode },
        controller.signal,
      );

      setResult(response.result);
      setSettledKey(`${angleMode}:${trimmed}`);
      if (recordHistory) {
        evaluatedRef.current = true;
        remember(response.expression, response.result, response.angleMode);
      }
      return response.result;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return null;
      }
      if (err instanceof CalculatorApiError) {
        setError(formatCalculatorError(err.code, err.message));
      } else {
        setError('An unexpected error occurred while evaluating the expression.');
      }
      return null;
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        inFlightKeyRef.current = null;
        setIsLoading(false);
      }
    }
  }, [expression, angleMode, cancelPreviewTimer, remember]);

  useEffect(() => {
    cancelPreviewTimer();

    const trimmed = expression.trim();
    const completed = closeOpenParentheses(trimmed);
    const key = `${angleMode}:${completed}`;
    if (trimmed !== '' && committedKeyRef.current === key) {
      return;
    }

    const seq = ++previewSeqRef.current;
    abortRef.current?.abort();
    abortRef.current = null;
    inFlightKeyRef.current = null;
    setIsLoading(false);

    if (trimmed === '' || expressionLooksIncomplete(trimmed)) {
      setResult(null);
      setError(null);
      return;
    }

    previewTimerRef.current = setTimeout(() => {
      previewTimerRef.current = null;
      if (seq !== previewSeqRef.current) {
        return;
      }

      const prepared = fixPrefixOperators(closeOpenParentheses(trimmed));
      const shownExpression =
        prepared.warning && prepared.expression !== expression ? prepared.expression : expression;
      if (prepared.warning) {
        setWarning(prepared.warning);
        setError(null);
        if (prepared.expression !== expression) {
          committedKeyRef.current = `${angleMode}:${prepared.expression}`;
          setExpressionState(prepared.expression);
        }
      }

      const controller = new AbortController();
      abortRef.current = controller;

      void (async () => {
        try {
          const response = await evaluateExpression(
            { expression: prepared.expression, angleMode },
            controller.signal,
          );
          if (seq !== previewSeqRef.current) {
            return;
          }
          setResult(response.result);
          setSettledKey(`${angleMode}:${shownExpression}`);
          setError(null);
          remember(shownExpression, response.result, angleMode);
        } catch (err) {
          if (seq !== previewSeqRef.current) {
            return;
          }
          if (err instanceof DOMException && err.name === 'AbortError') {
            return;
          }
          setResult(null);
          if (err instanceof CalculatorApiError) {
            setError(formatCalculatorError(err.code, err.message));
          } else {
            setError('An unexpected error occurred while evaluating the expression.');
          }
        } finally {
          if (abortRef.current === controller) {
            abortRef.current = null;
          }
        }
      })();
    }, PREVIEW_DELAY_MS);

    return () => cancelPreviewTimer();
  }, [expression, angleMode, cancelPreviewTimer, remember]);

  const memoryClear = useCallback(() => {
    setMemory(null);
  }, []);

  const memoryRecall = useCallback(() => {
    if (memory === null) {
      return;
    }
    const startFresh = evaluatedRef.current;
    evaluatedRef.current = false;
    setExpressionState((prev) => insertMemoryValue(prev, formatResult(memory), startFresh));
    setError(null);
    setWarning(null);
  }, [memory]);

  const resolveValueForMemory = useCallback(async (): Promise<number | null> => {
    if (expression.trim() !== '') {
      if (settledKey === `${angleMode}:${expression}` && result !== null) {
        return result;
      }
      return evaluate({ recordHistory: false });
    }
    return result;
  }, [expression, result, evaluate, settledKey, angleMode]);

  const memoryAdd = useCallback(async () => {
    const val = await resolveValueForMemory();
    if (val === null) {
      return;
    }
    setMemory((prev) => {
      const next = (prev ?? 0) + val;
      if (!Number.isFinite(next)) {
        setError('Memory value overflows finite range.');
        return prev;
      }
      return next;
    });
  }, [resolveValueForMemory]);

  const memorySubtract = useCallback(async () => {
    const val = await resolveValueForMemory();
    if (val === null) {
      return;
    }
    setMemory((prev) => {
      const next = (prev ?? 0) - val;
      if (!Number.isFinite(next)) {
        setError('Memory value overflows finite range.');
        return prev;
      }
      return next;
    });
  }, [resolveValueForMemory]);

  const selectHistoryItem = useCallback((item: HistoryItem) => {
    setExpressionState(item.expression);
    setResult(item.result);
    setSettledKey(`${item.angleMode}:${item.expression}`);
    setAngleMode(item.angleMode);
    setError(null);
    setWarning(null);
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
  }, []);

  useEffect(() => {
    const handleWindowKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTextInput =
        target !== null &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        e.preventDefault();
        clear();
        return;
      }

      // Let direct typing inside the expression input work natively without double entry.
      if (isTextInput) {
        return;
      }

      if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        void evaluate();
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        deleteLast();
        return;
      }

      if (DIRECT_KEY_TOKENS.has(e.key)) {
        e.preventDefault();
        insertToken(e.key);
      }
    };

    window.addEventListener('keydown', handleWindowKeyDown);
    return () => window.removeEventListener('keydown', handleWindowKeyDown);
  }, [clear, deleteLast, evaluate, insertToken]);

  return {
    expression,
    result,
    angleMode,
    memory,
    history,
    isLoading,
    error,
    warning,
    expressionSettled: settledKey === `${angleMode}:${expression}` && result !== null,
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
  };
}
