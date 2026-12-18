import { describe, expect, it } from 'vitest';
import {
  closeOpenParentheses,
  expressionLooksIncomplete,
  expressionUsesTrig,
  fixPrefixOperators,
  formatCalculatorError,
  formatResult,
  insertMemoryValue,
  isMathOperation,
  isNamedConstant,
  placeToken,
  resolveComma,
  toggleExpressionSign,
} from './format';

describe('formatResult', () => {
  it('formats zero and negative zero as 0', () => {
    expect(formatResult(0)).toBe('0');
    expect(formatResult(-0)).toBe('0');
  });

  it('formats regular integers and decimals cleanly', () => {
    expect(formatResult(42)).toBe('42');
    expect(formatResult(10.5)).toBe('10.5');
    expect(formatResult(0.1 + 0.2)).toBe('0.3');
  });

  it('hides float noise that is only a hair away from a simple number', () => {
    expect(formatResult(0.49999999999999994)).toBe('0.5');
    expect(formatResult(1.9999999999999998)).toBe('2');
  });

  it('formats very large and very small numbers in scientific notation', () => {
    expect(formatResult(1e15)).toBe('1e+15');
    expect(formatResult(1.5e-7)).toBe('1.5e-7');
  });

  it('returns Error for non-finite values', () => {
    expect(formatResult(Number.NaN)).toBe('Error');
    expect(formatResult(Number.POSITIVE_INFINITY)).toBe('Error');
  });
});

describe('formatCalculatorError', () => {
  it('uses plain sentences for math failures and drops the character index', () => {
    expect(formatCalculatorError('DIVISION_BY_ZERO', 'division by zero')).toBe(
      'Cannot divide by zero',
    );
    expect(formatCalculatorError('TRIG_SINGULARITY', 'tan(90 deg) is undefined')).toBe(
      'Tangent is undefined for this angle',
    );
    expect(formatCalculatorError('OVERFLOW', 'factorial input exceeds maximum')).toBe(
      'Result is too large',
    );
  });

  it('keeps a specific server message without a position suffix', () => {
    expect(
      formatCalculatorError(
        'DOMAIN_ERROR',
        'square root of a negative number is undefined in real numbers',
      ),
    ).toBe('Square root of a negative number is undefined in real numbers');
    expect(formatCalculatorError('SYNTAX_ERROR', '')).toBe(
      'Could not evaluate that expression',
    );
  });
});

describe('closeOpenParentheses', () => {
  it('appends a closing parenthesis for each one left open', () => {
    expect(closeOpenParentheses('1/(9')).toBe('1/(9)');
    expect(closeOpenParentheses('sin(30')).toBe('sin(30)');
    expect(closeOpenParentheses('((1+2)')).toBe('((1+2))');
  });

  it('leaves balanced expressions and extra closing parentheses unchanged', () => {
    expect(closeOpenParentheses('1/(9)')).toBe('1/(9)');
    expect(closeOpenParentheses('1+2)')).toBe('1+2)');
    expect(closeOpenParentheses('')).toBe('');
  });
});

describe('isMathOperation', () => {
  it('accepts expressions that combine values', () => {
    expect(isMathOperation('3+3')).toBe(true);
    expect(isMathOperation('3^2')).toBe(true);
    expect(isMathOperation('sin(30)')).toBe(true);
  });

  it('rejects a plain number or constant', () => {
    expect(isMathOperation('5')).toBe(false);
    expect(isMathOperation('-5')).toBe(false);
    expect(isMathOperation('pi')).toBe(false);
  });
});

describe('expressionLooksIncomplete', () => {
  it('treats a trailing operator as still being typed', () => {
    expect(expressionLooksIncomplete('')).toBe(true);
    expect(expressionLooksIncomplete('3^')).toBe(true);
    expect(expressionLooksIncomplete('1/( ')).toBe(true);
    expect(expressionLooksIncomplete('3.')).toBe(true);
  });

  it('treats a value as ready to evaluate', () => {
    expect(expressionLooksIncomplete('3^2')).toBe(false);
    expect(expressionLooksIncomplete('5!')).toBe(false);
    expect(expressionLooksIncomplete('sin(30')).toBe(false);
  });

  it('treats a factorial sign with no number yet as unfinished', () => {
    expect(expressionLooksIncomplete('!')).toBe(true);
    expect(expressionLooksIncomplete('3+!')).toBe(true);
  });
});

describe('fixPrefixOperators', () => {
  it('moves a leading factorial to after the value', () => {
    expect(fixPrefixOperators('!10')).toEqual({
      expression: '10!',
      warning: 'Factorial is written after the number. Changed !10 to 10!.',
    });
    expect(fixPrefixOperators('5+!10')).toEqual({
      expression: '5+10!',
      warning: 'Factorial is written after the number. Changed 5+!10 to 5+10!.',
    });
    expect(fixPrefixOperators('!(2+3)')).toEqual({
      expression: '(2+3)!',
      warning: 'Factorial is written after the number. Changed !(2+3) to (2+3)!.',
    });
    expect(fixPrefixOperators('!sin(30)')).toEqual({
      expression: 'sin(30)!',
      warning: 'Factorial is written after the number. Changed !sin(30) to sin(30)!.',
    });
  });

  it('leaves a factorial that is already after the number unchanged', () => {
    expect(fixPrefixOperators('5!')).toEqual({ expression: '5!', warning: null });
    expect(fixPrefixOperators('50%')).toEqual({ expression: '50%', warning: null });
    expect(fixPrefixOperators('!')).toEqual({ expression: '!', warning: null });
  });

  it('moves a leading percent the same way', () => {
    expect(fixPrefixOperators('%50')).toEqual({
      expression: '50%',
      warning: 'Percent is written after the number. Changed %50 to 50%.',
    });
  });
});

describe('placeToken', () => {
  it('applies a function to the value on screen', () => {
    expect(placeToken('9', 'sqrt(')).toBe('sqrt(9)');
    expect(placeToken('9', '1/(')).toBe('1/(9)');
    expect(placeToken('2+9', 'sqrt(')).toBe('2+sqrt(9)');
    expect(placeToken('2+', 'sqrt(')).toBe('2+sqrt(');
    expect(placeToken('', 'sin(')).toBe('sin(');
  });

  it('starts a new number after a value that cannot take another digit', () => {
    expect(placeToken('50%', '7')).toBe('7');
    expect(placeToken('sin(30)', '2')).toBe('2');
    expect(placeToken('5+6', '7')).toBe('5+67');
  });

  it('after equals, a digit starts over and a function wraps the whole result', () => {
    expect(placeToken('5+6', '7', true)).toBe('7');
    expect(placeToken('5+6', '+', true)).toBe('5+6+');
    expect(placeToken('5+6', 'sqrt(', true)).toBe('sqrt(5+6)');
    expect(placeToken('5+6', '^2', true)).toBe('(5+6)^2');
  });

  it('uses a comma as a decimal except inside nthroot', () => {
    expect(resolveComma('3')).toBe('.');
    expect(resolveComma('nthroot(8')).toBe(', ');
    expect(placeToken('3', ',')).toBe('3.');
    expect(placeToken('nthroot(8', ', ')).toBe('nthroot(8, ');
  });

  it('inserts a multiply when memory is recalled onto a number', () => {
    expect(insertMemoryValue('2', '7')).toBe('2*7');
    expect(insertMemoryValue('2+', '7')).toBe('2+7');
    expect(insertMemoryValue('', '7')).toBe('7');
    expect(insertMemoryValue('5+6', '7', true)).toBe('(5+6)*7');
  });
});

describe('expression helpers', () => {
  it('recognizes a named constant and a trig call', () => {
    expect(isNamedConstant('pi')).toBe(true);
    expect(isNamedConstant('5')).toBe(false);
    expect(expressionUsesTrig('sin(30)')).toBe(true);
    expect(expressionUsesTrig('2+2')).toBe(false);
  });
});

describe('toggleExpressionSign', () => {
  it('handles empty and unary minus', () => {
    expect(toggleExpressionSign('')).toBe('-');
    expect(toggleExpressionSign('-')).toBe('');
  });

  it('toggles sign on simple numbers', () => {
    expect(toggleExpressionSign('42')).toBe('-42');
    expect(toggleExpressionSign('-42')).toBe('42');
    expect(toggleExpressionSign('1.5e-3')).toBe('-1.5e-3');
  });

  it('wraps and unwraps compound expressions', () => {
    expect(toggleExpressionSign('2 + 3')).toBe('-(2 + 3)');
    expect(toggleExpressionSign('-(2 + 3)')).toBe('2 + 3');
  });
});
