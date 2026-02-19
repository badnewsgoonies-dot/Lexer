import {
  type CallExpr,
  type Expr,
  type Program,
  type Statement,
} from '../shared/ast.js';
import { RuntimeError } from '../shared/errors.js';
import type { SourceLocation } from '../shared/source.js';
import { TokenType, type Token } from '../shared/tokens.js';
import type { NativeFunction, RuFunction, RuMap, RuValue } from '../shared/values.js';
import { Interpreter } from '../lang/interpreter.js';
import { Lexer } from '../lang/lexer.js';
import { Parser } from '../lang/parser.js';

export interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

export interface TestSuiteResult {
  name: string;
  tests: TestResult[];
  passed: number;
  failed: number;
}

function isCallable(value: RuValue): value is RuFunction | NativeFunction {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  return (
    ('call' in value && 'arity' in value) ||
    ('params' in value && 'body' in value && 'closure' in value)
  );
}

function isRuMap(value: RuValue): value is RuMap {
  return typeof value === 'object' && value !== null && 'entries' in value;
}

function valueToString(value: RuValue): string {
  if (value === null) {
    return 'nil';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return `${value}`;
  }
  if (isRuMap(value)) {
    const parts: string[] = [];
    for (const [key, entry] of value.entries.entries()) {
      parts.push(`${key}: ${valueToString(entry)}`);
    }
    return `{${parts.join(', ')}}`;
  }
  if (typeof value === 'object' && value !== null && 'elements' in value) {
    const elements = (value.elements as RuValue[]).map((item) => valueToString(item));
    return `[${elements.join(', ')}]`;
  }
  return String(value);
}

function deepEqual(left: RuValue, right: RuValue): boolean {
  if (Object.is(left, right)) {
    return true;
  }

  const leftIsArray = typeof left === 'object' && left !== null && 'elements' in left;
  const rightIsArray = typeof right === 'object' && right !== null && 'elements' in right;

  if (leftIsArray && rightIsArray) {
    const leftElements = left.elements as RuValue[];
    const rightElements = right.elements as RuValue[];
    if (leftElements.length !== rightElements.length) {
      return false;
    }
    for (let i = 0; i < leftElements.length; i += 1) {
      if (!deepEqual(leftElements[i], rightElements[i])) {
        return false;
      }
    }
    return true;
  }

  if (isRuMap(left) && isRuMap(right)) {
    if (left.entries.size !== right.entries.size) {
      return false;
    }

    for (const [key, value] of left.entries.entries()) {
      if (!right.entries.has(key)) {
        return false;
      }
      if (!deepEqual(value, right.entries.get(key) as RuValue)) {
        return false;
      }
    }

    return true;
  }

  return false;
}

function formatError(error: unknown): string {
  if (error && typeof error === 'object' && 'format' in error) {
    const maybeWithFormat = error as { format?: () => string };
    if (typeof maybeWithFormat.format === 'function') {
      return maybeWithFormat.format();
    }
  }

  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function normalizeTestingTokens(tokens: Token[]): Token[] {
  return tokens.map((token) => {
    if (
      token.type === TokenType.Describe ||
      token.type === TokenType.It ||
      token.type === TokenType.Expect
    ) {
      return {
        ...token,
        type: TokenType.Identifier,
      };
    }
    return token;
  });
}

function extractCallName(expression: Expr): string | null {
  if (expression.type !== 'CallExpr') {
    return null;
  }

  if (expression.callee.type === 'VariableExpr') {
    return expression.callee.name.lexeme;
  }

  return null;
}

function collectCalls(statements: Statement[]): { describeCalls: number; itCalls: number } {
  const counts = { describeCalls: 0, itCalls: 0 };

  const walkExpression = (expression: Expr): void => {
    if (expression.type === 'CallExpr') {
      const callName = extractCallName(expression);
      if (callName === 'describe') {
        counts.describeCalls += 1;
      }
      if (callName === 'it') {
        counts.itCalls += 1;
      }
      walkExpression(expression.callee);
      for (const arg of expression.args) {
        walkExpression(arg);
      }
      return;
    }

    switch (expression.type) {
      case 'BinaryExpr':
      case 'LogicalExpr':
        walkExpression(expression.left);
        walkExpression(expression.right);
        return;
      case 'UnaryExpr':
        walkExpression(expression.operand);
        return;
      case 'GroupingExpr':
        walkExpression(expression.expression);
        return;
      case 'AssignExpr':
      case 'CompoundAssignExpr':
        walkExpression(expression.value);
        return;
      case 'ArrayExpr':
        for (const element of expression.elements) {
          walkExpression(element);
        }
        return;
      case 'MapExpr':
        for (let i = 0; i < expression.keys.length; i += 1) {
          walkExpression(expression.keys[i]);
          walkExpression(expression.values[i]);
        }
        return;
      case 'TernaryExpr':
        walkExpression(expression.condition);
        walkExpression(expression.then);
        walkExpression(expression.else_);
        return;
      case 'StringInterpExpr':
        for (const part of expression.parts) {
          if (typeof part !== 'string') {
            walkExpression(part);
          }
        }
        return;
      case 'MemberExpr':
        walkExpression(expression.object);
        return;
      case 'IndexExpr':
        walkExpression(expression.object);
        walkExpression(expression.index);
        return;
      default:
        return;
    }
  };

  const walkStatement = (statement: Statement): void => {
    switch (statement.type) {
      case 'ExpressionStmt':
        walkExpression(statement.expression);
        return;
      case 'BlockStmt':
        for (const child of statement.statements) {
          walkStatement(child);
        }
        return;
      case 'IfStmt':
        walkExpression(statement.condition);
        walkStatement(statement.then);
        if (statement.else_) {
          walkStatement(statement.else_);
        }
        return;
      case 'WhileStmt':
        walkExpression(statement.condition);
        walkStatement(statement.body);
        return;
      case 'ForInStmt':
        walkExpression(statement.iterable);
        walkStatement(statement.body);
        return;
      case 'ReturnStmt':
        if (statement.value) {
          walkExpression(statement.value);
        }
        return;
      case 'LetStmt':
      case 'ConstStmt':
        walkExpression(statement.initializer);
        return;
      case 'FunctionDecl':
        walkStatement(statement.body);
        return;
      case 'ClassDecl':
        for (const method of statement.methods) {
          walkStatement(method.body);
        }
        return;
      default:
        return;
    }
  };

  for (const statement of statements) {
    walkStatement(statement);
  }

  return counts;
}

function parseTestProgram(source: string): { program: Program | null; parseErrors: string[] } {
  try {
    const lexer = new Lexer(source);
    const rawTokens = lexer.tokenize();
    const tokens = normalizeTestingTokens(rawTokens);
    const parser = new Parser(tokens);
    const program = parser.parse();

    if (parser.errors.length > 0) {
      return {
        program: null,
        parseErrors: parser.errors.map((error) => error.format()),
      };
    }

    return { program, parseErrors: [] };
  } catch (error) {
    return {
      program: null,
      parseErrors: [formatError(error)],
    };
  }
}

export function runTests(source: string): TestSuiteResult[] {
  const suites: TestSuiteResult[] = [];
  const suiteStack: TestSuiteResult[] = [];

  const parsed = parseTestProgram(source);
  if (!parsed.program) {
    return [
      {
        name: '<parse>',
        tests: parsed.parseErrors.map((message, index) => ({
          name: `parse error ${index + 1}`,
          passed: false,
          error: message,
        })),
        passed: 0,
        failed: parsed.parseErrors.length,
      },
    ];
  }

  const callCounts = collectCalls(parsed.program.body);
  if (callCounts.describeCalls === 0 && callCounts.itCalls === 0) {
    return [];
  }

  const interpreter = new Interpreter();
  const globals = (interpreter as unknown as {
    globals: { define: (name: string, value: RuValue, isConst?: boolean) => void };
  }).globals;

  const assertWithMessage = (condition: boolean, message: string): void => {
    if (!condition) {
      throw new RuntimeError(message);
    }
  };

  const invokeCallback = (callback: RuValue, location?: SourceLocation): void => {
    if (!isCallable(callback)) {
      throw new RuntimeError('Expected a function callback.', location);
    }
    interpreter.callFunction(callback as RuFunction | NativeFunction, []);
  };

  const expectFn: NativeFunction = {
    name: 'expect',
    arity: 1,
    call: (actual: RuValue): RuValue => {
      const toBe: NativeFunction = {
        name: 'toBe',
        arity: 1,
        call: (expected: RuValue): RuValue => {
          assertWithMessage(
            Object.is(actual, expected),
            `Expected ${valueToString(actual)} to be ${valueToString(expected)}.`,
          );
          return null;
        },
      };

      const toEqual: NativeFunction = {
        name: 'toEqual',
        arity: 1,
        call: (expected: RuValue): RuValue => {
          assertWithMessage(
            deepEqual(actual, expected),
            `Expected ${valueToString(actual)} to equal ${valueToString(expected)}.`,
          );
          return null;
        },
      };

      return {
        entries: new Map<string, RuValue>([
          ['toBe', toBe],
          ['toEqual', toEqual],
        ]),
      };
    },
  };

  const expectEqFn: NativeFunction = {
    name: 'expect_eq',
    arity: 2,
    call: (actual: RuValue, expected: RuValue): RuValue => {
      assertWithMessage(
        deepEqual(actual, expected),
        `Expected ${valueToString(actual)} to equal ${valueToString(expected)}.`,
      );
      return null;
    },
  };

  const expectNeqFn: NativeFunction = {
    name: 'expect_neq',
    arity: 2,
    call: (actual: RuValue, expected: RuValue): RuValue => {
      assertWithMessage(
        !deepEqual(actual, expected),
        `Expected ${valueToString(actual)} to not equal ${valueToString(expected)}.`,
      );
      return null;
    },
  };

  const expectTruthyFn: NativeFunction = {
    name: 'expect_truthy',
    arity: 1,
    call: (value: RuValue): RuValue => {
      assertWithMessage(value !== false && value !== null, `Expected ${valueToString(value)} to be truthy.`);
      return null;
    },
  };

  const expectFalsyFn: NativeFunction = {
    name: 'expect_falsy',
    arity: 1,
    call: (value: RuValue): RuValue => {
      assertWithMessage(value === false || value === null, `Expected ${valueToString(value)} to be falsy.`);
      return null;
    },
  };

  const describeFn: NativeFunction = {
    name: 'describe',
    arity: 2,
    call: (nameValue: RuValue, callback: RuValue): RuValue => {
      const suite: TestSuiteResult = {
        name: typeof nameValue === 'string' ? nameValue : valueToString(nameValue),
        tests: [],
        passed: 0,
        failed: 0,
      };

      suites.push(suite);
      suiteStack.push(suite);
      try {
        invokeCallback(callback);
      } finally {
        suiteStack.pop();
      }

      return null;
    },
  };

  const itFn: NativeFunction = {
    name: 'it',
    arity: 2,
    call: (nameValue: RuValue, callback: RuValue): RuValue => {
      const currentSuite = suiteStack[suiteStack.length - 1];
      if (!currentSuite) {
        throw new RuntimeError("'it' must be called inside 'describe'.");
      }

      const testResult: TestResult = {
        name: typeof nameValue === 'string' ? nameValue : valueToString(nameValue),
        passed: true,
      };
      currentSuite.tests.push(testResult);

      try {
        invokeCallback(callback);
        currentSuite.passed += 1;
      } catch (error) {
        testResult.passed = false;
        testResult.error = formatError(error);
        currentSuite.failed += 1;
      }

      return null;
    },
  };

  globals.define('describe', describeFn, true);
  globals.define('it', itFn, true);
  globals.define('expect', expectFn, true);
  globals.define('expect_eq', expectEqFn, true);
  globals.define('expect_neq', expectNeqFn, true);
  globals.define('expect_truthy', expectTruthyFn, true);
  globals.define('expect_falsy', expectFalsyFn, true);

  try {
    interpreter.interpret(parsed.program);
  } catch (error) {
    const rootSuite: TestSuiteResult = {
      name: '<runtime>',
      tests: [
        {
          name: 'runtime',
          passed: false,
          error: formatError(error),
        },
      ],
      passed: 0,
      failed: 1,
    };
    suites.push(rootSuite);
  }

  return suites;
}
