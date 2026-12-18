/**
 * Formats a finite number returned by the backend API for clean display.
 * This performs display formatting only — no mathematical expression evaluation.
 */
export function formatCalculatorError(code: string, message: string): string {
  switch (code) {
    case 'DIVISION_BY_ZERO':
      return 'Cannot divide by zero';
    case 'TRIG_SINGULARITY':
      return 'Tangent is undefined for this angle';
    case 'OVERFLOW':
      return 'Result is too large';
    default: {
      const trimmed = message.trim();
      if (trimmed === '') {
        return 'Could not evaluate that expression';
      }
      return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
    }
  }
}

export function formatResult(value: number): string {
  if (!Number.isFinite(value)) {
    return 'Error';
  }
  if (Object.is(value, -0) || value === 0) {
    return '0';
  }

  const abs = Math.abs(value);
  if (abs >= 1e12 || abs < 1e-6) {
    const exp = value.toExponential(8);
    return exp.replace(/(\.\d*?[1-9])0+e/, '$1e').replace(/\.0+e/, 'e');
  }

  return Number(value.toPrecision(12)).toString();
}

/**
 * Appends one ')' for each '(' that was never closed.
 * Extra closing parentheses are left alone so the backend can still report them.
 */
export function closeOpenParentheses(expression: string): string {
  let open = 0;
  for (const ch of expression) {
    if (ch === '(') {
      open += 1;
    } else if (ch === ')' && open > 0) {
      open -= 1;
    }
  }
  if (open === 0) {
    return expression;
  }
  return expression + ')'.repeat(open);
}

/**
 * A bare number or constant is not an operation. 3+3, 3^2, and sin(30) are.
 */
export function isMathOperation(expression: string): boolean {
  const trimmed = expression.trim();
  if (trimmed === '') {
    return false;
  }
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(trimmed)) {
    return false;
  }
  if (/^[+-]?(?:pi|e|tau)$/i.test(trimmed)) {
    return false;
  }
  return true;
}

/**
 * True when the user is still typing an operator or an opening parenthesis.
 * A finished value such as "3^2" or "5!" is ready to evaluate.
 */
export function expressionLooksIncomplete(expression: string): boolean {
  const trimmed = expression.trim();
  if (trimmed === '') {
    return true;
  }
  if (/[+\-*/^(.,]$/.test(trimmed)) {
    return true;
  }
  return hasDanglingPostfixOperator(trimmed);
}

function hasDanglingPostfixOperator(expression: string): boolean {
  if (!/[!%]$/.test(expression)) {
    return false;
  }
  const before = expression.slice(0, -1).trimEnd();
  if (before === '') {
    return true;
  }
  return /[+\-*/^(,!%]$/.test(before);
}

export interface ExpressionFix {
  expression: string;
  warning: string | null;
}

function at(expression: string, index: number): string {
  return expression.charAt(index);
}

function isPrefixSlot(expression: string, index: number): boolean {
  let i = index - 1;
  while (i >= 0 && expression[i] === ' ') {
    i -= 1;
  }
  if (i < 0) {
    return true;
  }
  return '+-*/^(,!%'.includes(at(expression, i));
}

function skipSpaces(expression: string, index: number): number {
  let i = index;
  while (i < expression.length && expression[i] === ' ') {
    i += 1;
  }
  return i;
}

function scanBalanced(expression: string, openIndex: number): number {
  let depth = 0;
  for (let i = openIndex; i < expression.length; i += 1) {
    if (expression[i] === '(') {
      depth += 1;
    } else if (expression[i] === ')') {
      depth -= 1;
      if (depth === 0) {
        return i + 1;
      }
    }
  }
  return -1;
}

function scanNumber(expression: string, start: number): number {
  const match = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(expression.slice(start));
  if (!match) {
    return start;
  }
  return start + match[0].length;
}

function scanAtom(expression: string, start: number): number {
  const i = skipSpaces(expression, start);
  if (i >= expression.length) {
    return start;
  }

  if ((expression[i] === '+' || expression[i] === '-') && isPrefixSlot(expression, i)) {
    const after = scanAtom(expression, i + 1);
    if (after <= i + 1) {
      return start;
    }
    return after;
  }

  if (expression[i] === '(') {
    const end = scanBalanced(expression, i);
    return end === -1 ? start : end;
  }

  if (/[0-9.]/.test(at(expression, i))) {
    const end = scanNumber(expression, i);
    return end === i ? start : end;
  }

  if (/[A-Za-z_]/.test(at(expression, i))) {
    let j = i + 1;
    while (j < expression.length && /[A-Za-z0-9_]/.test(at(expression, j))) {
      j += 1;
    }
    const callOpen = skipSpaces(expression, j);
    if (expression[callOpen] === '(') {
      const callEnd = scanBalanced(expression, callOpen);
      return callEnd === -1 ? start : callEnd;
    }
    return j;
  }

  return start;
}

/**
 * Moves a leading ! or % to after the value it applies to.
 * 5! and 50% are already valid and are left unchanged.
 */
export function fixPrefixOperators(expression: string): ExpressionFix {
  let out = '';
  let i = 0;
  let movedFactorial = false;
  let movedPercent = false;

  while (i < expression.length) {
    const ch = expression[i];
    if ((ch === '!' || ch === '%') && isPrefixSlot(expression, i)) {
      const marks: string[] = [];
      while (i < expression.length && (expression[i] === '!' || expression[i] === '%')) {
        marks.push(at(expression, i));
        if (expression[i] === '!') {
          movedFactorial = true;
        } else {
          movedPercent = true;
        }
        i += 1;
        i = skipSpaces(expression, i);
      }

      const atomEnd = scanAtom(expression, i);
      if (atomEnd === i) {
        out += marks.join('');
        continue;
      }

      const atom = expression.slice(i, atomEnd).trim();
      const value = atom.startsWith('+') || atom.startsWith('-') ? `(${atom})` : atom;
      out += value + marks.join('');
      i = atomEnd;
      continue;
    }

    out += ch;
    i += 1;
  }

  if (out === expression) {
    return { expression, warning: null };
  }

  const warning = movedFactorial && movedPercent
    ? `Factorial and percent are written after the number. Changed ${expression.trim()} to ${out}.`
    : movedFactorial
      ? `Factorial is written after the number. Changed ${expression.trim()} to ${out}.`
      : `Percent is written after the number. Changed ${expression.trim()} to ${out}.`;

  return { expression: out, warning };
}

const WRAPPERS = new Set([
  'sin(',
  'cos(',
  'tan(',
  'asin(',
  'acos(',
  'atan(',
  'log(',
  'ln(',
  'log2(',
  'exp(',
  'sqrt(',
  'cbrt(',
  'abs(',
  '1/(',
  'nthroot(',
]);

const CONSTANTS = new Set(['pi', 'e', 'tau']);

export function isNamedConstant(expression: string): boolean {
  return /^[+-]?(?:pi|e|tau)$/i.test(expression.trim());
}

export function expressionUsesTrig(expression: string): boolean {
  return /(?:asin|acos|atan|sin|cos|tan)\s*\(/i.test(expression);
}

function skipSpacesAt(expression: string, index: number): number {
  let i = index;
  while (i < expression.length && expression[i] === ' ') {
    i += 1;
  }
  return i;
}

function innermostCall(expression: string): string | null {
  const stack: string[] = [];
  for (let i = 0; i < expression.length; i += 1) {
    const ch = at(expression, i);
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < expression.length && /[A-Za-z0-9_]/.test(at(expression, j))) {
        j += 1;
      }
      const name = expression.slice(i, j);
      const next = skipSpacesAt(expression, j);
      if (expression[next] === '(') {
        stack.push(name.toLowerCase());
        i = next;
        continue;
      }
      i = j - 1;
      continue;
    }
    if (ch === '(') {
      stack.push('');
    } else if (ch === ')' && stack.length > 0) {
      stack.pop();
    }
  }
  return stack.at(-1) ?? null;
}

export function resolveComma(expression: string): string {
  return innermostCall(expression) === 'nthroot' ? ', ' : '.';
}

function matchingOpen(expression: string, closeIndex: number): number {
  let depth = 0;
  for (let i = closeIndex; i >= 0; i -= 1) {
    if (expression[i] === ')') {
      depth += 1;
    } else if (expression[i] === '(') {
      depth -= 1;
      if (depth === 0) {
        return i;
      }
    }
  }
  return -1;
}

function trailingValue(expression: string): { start: number; end: number } | null {
  const end = expression.trimEnd().length;
  if (end === 0) {
    return null;
  }

  let i = end - 1;
  while (i >= 0 && (expression[i] === '!' || expression[i] === '%')) {
    i -= 1;
    while (i >= 0 && expression[i] === ' ') {
      i -= 1;
    }
  }
  if (i < 0) {
    return null;
  }

  let start: number;
  const ch = at(expression, i);
  if (ch === ')') {
    const open = matchingOpen(expression, i);
    if (open < 0) {
      return null;
    }
    start = open;
    let j = open - 1;
    while (j >= 0 && expression[j] === ' ') {
      j -= 1;
    }
    if (j >= 0 && /[A-Za-z0-9_]/.test(at(expression, j))) {
      while (j >= 0 && /[A-Za-z0-9_]/.test(at(expression, j))) {
        j -= 1;
      }
      start = j + 1;
    }
  } else if (/[0-9.]/.test(ch)) {
    start = i;
    while (start > 0 && /[0-9.]/.test(at(expression, start - 1))) {
      start -= 1;
    }
    let k = start - 1;
    if (k >= 0 && (expression[k] === '+' || expression[k] === '-')) {
      const mark = k - 1;
      if (mark >= 0 && (expression[mark] === 'e' || expression[mark] === 'E')) {
        k = mark - 1;
        while (k >= 0 && /[0-9.]/.test(at(expression, k))) {
          k -= 1;
        }
        start = k + 1;
      }
    } else if (k >= 0 && (expression[k] === 'e' || expression[k] === 'E')) {
      k -= 1;
      while (k >= 0 && /[0-9.]/.test(at(expression, k))) {
        k -= 1;
      }
      start = k + 1;
    }
  } else if (/[A-Za-z_]/.test(ch)) {
    start = i;
    while (start > 0 && /[A-Za-z0-9_]/.test(at(expression, start - 1))) {
      start -= 1;
    }
  } else {
    return null;
  }

  if (expression[start] === '(' && start >= 2 && expression.slice(start - 2, start) === '1/') {
    const before = start - 3;
    if (before < 0 || /[+\-*/^(,]/.test(at(expression, before))) {
      start -= 2;
    }
  }

  return { start, end };
}

function canContinueNumber(expression: string): boolean {
  const trimmed = expression.trimEnd();
  if (trimmed === '') {
    return true;
  }
  return /[+\-*/^(,.]$/.test(trimmed) || /\d$/.test(trimmed);
}

function endsWithValue(expression: string): boolean {
  const span = trailingValue(expression);
  return span !== null && span.end === expression.trimEnd().length;
}

function wrapValue(prefix: string, value: string): string {
  if (prefix === 'nthroot(') {
    return `nthroot(${value}, `;
  }
  return `${prefix}${value})`;
}

/**
 * Keypad insertion. A function key applies to the value on screen.
 * A digit after a finished value starts a new number instead of sticking to it.
 * After equals, the next digit starts over and a function applies to the whole result.
 */
export function placeToken(expression: string, token: string, startFresh = false): string {
  const incoming = token === ',' || token === ', ' ? resolveComma(expression) : token;
  const freshValue =
    isDigitToken(incoming) ||
    incoming === '.' ||
    CONSTANTS.has(incoming) ||
    incoming === '(' ||
    WRAPPERS.has(incoming);
  const freshPostfix =
    incoming === '^2' || incoming === '^3' || incoming === '^' || incoming === '!' || incoming === '%';

  if (startFresh && freshValue) {
    if (WRAPPERS.has(incoming)) {
      const value = expression.trim();
      if (value === '') {
        return incoming;
      }
      return wrapValue(incoming, value);
    }
    if (incoming === '.') {
      return '0.';
    }
    return incoming;
  }

  if (startFresh && freshPostfix) {
    const value = expression.trim();
    if (value === '') {
      return incoming;
    }
    const span = trailingValue(expression);
    if (span && span.start === 0) {
      return expression + incoming;
    }
    return `(${value})${incoming}`;
  }

  if (WRAPPERS.has(incoming)) {
    const span = trailingValue(expression);
    if (!span) {
      return expression + incoming;
    }
    return expression.slice(0, span.start) + wrapValue(incoming, expression.slice(span.start, span.end));
  }

  if ((isDigitToken(incoming) || incoming === '.') && !canContinueNumber(expression)) {
    return incoming === '.' ? '0.' : incoming;
  }

  if ((CONSTANTS.has(incoming) || incoming === '(') && endsWithValue(expression)) {
    return `${expression}*${incoming}`;
  }

  return expression + incoming;
}

function isDigitToken(token: string): boolean {
  return /^[0-9]$/.test(token);
}

export function insertMemoryValue(expression: string, value: string, startFresh = false): string {
  const trimmed = expression.trimEnd();
  if (trimmed === '' || /[+\-*/^(,]$/.test(trimmed)) {
    return expression + value;
  }
  if (startFresh) {
    const span = trailingValue(expression);
    if (span && span.start === 0) {
      return `${expression}*${value}`;
    }
    return `(${trimmed})*${value}`;
  }
  return `${expression}*${value}`;
}

/**
 * Pure input-editing helper for the +/- keypad button.
 */
export function toggleExpressionSign(expression: string): string {
  const trimmed = expression.trim();
  if (trimmed === '') {
    return '-';
  }
  if (trimmed === '-') {
    return '';
  }

  if (trimmed.startsWith('-(') && trimmed.endsWith(')')) {
    return trimmed.slice(2, -1);
  }

  const numericPattern = /^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
  if (numericPattern.test(trimmed)) {
    return trimmed.startsWith('-') ? trimmed.slice(1) : `-${trimmed}`;
  }

  return `-(${trimmed})`;
}
