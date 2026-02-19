import { RuntimeError } from '../shared/errors.js';
import type {
  Program,
  Expr,
  Statement,
  BinaryExpr,
  UnaryExpr,
  LiteralExpr,
  GroupingExpr,
  VariableExpr,
  AssignExpr,
  CallExpr,
  MemberExpr,
  ArrayExpr,
  MapExpr,
  LogicalExpr,
  TernaryExpr,
  StringInterpExpr,
  IndexExpr,
  CompoundAssignExpr,
  LetStmt,
  ConstStmt,
  ExpressionStmt,
  BlockStmt,
  IfStmt,
  WhileStmt,
  ForInStmt,
  ReturnStmt,
  FunctionDecl,
  ClassDecl,
} from '../shared/ast.js';
import { TokenType } from '../shared/tokens.js';
import type {
  RuValue,
  RuFunction,
  RuClass,
  RuInstance,
  RuArray,
  RuMap,
  NativeFunction,
} from '../shared/values.js';
import { Environment } from './environment.js';
import { parse } from './parser.js';
import { registerMathStdlib } from './stdlib/math.js';
import { registerStringStdlib } from './stdlib/string.js';
import { registerArrayStdlib } from './stdlib/array.js';
import { registerMapStdlib } from './stdlib/map.js';
import { registerIOStdlib } from './stdlib/io.js';
import { registerTypeStdlib } from './stdlib/type.js';

class ReturnSignal {
  public constructor(public value: RuValue) {}
}

function isNativeFunction(value: RuValue): value is NativeFunction {
  return typeof value === 'object' && value !== null && 'call' in value && 'arity' in value;
}

function isRuFunction(value: RuValue): value is RuFunction {
  return (
    typeof value === 'object' &&
    value !== null &&
    'params' in value &&
    'body' in value &&
    'closure' in value &&
    'isMethod' in value
  );
}

function isRuClass(value: RuValue): value is RuClass {
  return (
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    'methods' in value &&
    'fields' in value &&
    'superclass' in value
  );
}

function isRuInstance(value: RuValue): value is RuInstance {
  return typeof value === 'object' && value !== null && 'klass' in value && 'fields' in value;
}

function isRuArray(value: RuValue): value is RuArray {
  return typeof value === 'object' && value !== null && 'elements' in value;
}

function isRuMap(value: RuValue): value is RuMap {
  return typeof value === 'object' && value !== null && 'entries' in value;
}

export class Interpreter {
  private readonly globals: Environment;
  private env: Environment;

  public constructor() {
    this.globals = new Environment();
    this.env = this.globals;

    registerMathStdlib(this.globals);
    registerStringStdlib(this.globals);
    registerArrayStdlib(this.globals, this);
    registerMapStdlib(this.globals);
    registerIOStdlib(this.globals);
    registerTypeStdlib(this.globals);

    const rangeFn: NativeFunction = {
      name: 'range',
      arity: -1,
      call: (...args: RuValue[]): RuValue => {
        if (args.length !== 1 && args.length !== 2) {
          throw new RuntimeError(`Function 'range' expected 1 or 2 args, got ${args.length}.`);
        }

        const start = args.length === 1 ? 0 : this.expectNumber(args[0]);
        const end = args.length === 1 ? this.expectNumber(args[0]) : this.expectNumber(args[1]);

        const elements: RuValue[] = [];
        for (let i = start; i < end; i += 1) {
          elements.push(i);
        }
        return { elements };
      },
    };

    this.globals.define('range', rangeFn, true);
  }

  public interpret(program: Program): RuValue {
    let lastValue: RuValue = null;
    for (const statement of program.body) {
      try {
        lastValue = this.execute(statement);
      } catch (error) {
        if (error instanceof ReturnSignal) {
          throw new RuntimeError('Cannot return from top-level code.');
        }
        throw error;
      }
    }
    return lastValue;
  }

  public callFunction(fn: RuFunction | NativeFunction, args: RuValue[]): RuValue {
    if (isNativeFunction(fn)) {
      this.checkArity(fn.name, fn.arity, args.length);
      return fn.call(...args);
    }

    this.checkArity(fn.name ?? '<anonymous>', fn.params.length, args.length);

    const callEnv = new Environment(fn.closure as Environment);
    for (let i = 0; i < fn.params.length; i += 1) {
      callEnv.define(fn.params[i].name, args[i]);
    }

    if (fn.body.type !== 'BlockStmt') {
      throw new RuntimeError('Invalid function body.');
    }

    try {
      this.executeBlock(fn.body.statements, callEnv);
      return null;
    } catch (error) {
      if (error instanceof ReturnSignal) {
        return error.value;
      }
      throw error;
    }
  }

  private execute(statement: Statement): RuValue {
    switch (statement.type) {
      case 'LetStmt':
        return this.executeLet(statement);
      case 'ConstStmt':
        return this.executeConst(statement);
      case 'ExpressionStmt':
        return this.evaluate(statement.expression);
      case 'BlockStmt':
        return this.executeBlock(statement.statements, new Environment(this.env));
      case 'IfStmt':
        return this.executeIf(statement);
      case 'WhileStmt':
        return this.executeWhile(statement);
      case 'ForInStmt':
        return this.executeForIn(statement);
      case 'ReturnStmt':
        throw new ReturnSignal(statement.value ? this.evaluate(statement.value) : null);
      case 'ImportStmt':
        return null;
      case 'FunctionDecl':
        return this.executeFunctionDecl(statement);
      case 'ClassDecl':
        return this.executeClassDecl(statement);
      default:
        throw new RuntimeError(`Unsupported statement type '${(statement as { type: string }).type}'.`);
    }
  }

  private evaluate(expression: Expr): RuValue {
    switch (expression.type) {
      case 'LiteralExpr':
        return this.evaluateLiteral(expression);
      case 'GroupingExpr':
        return this.evaluate(expression.expression);
      case 'UnaryExpr':
        return this.evaluateUnary(expression);
      case 'BinaryExpr':
        return this.evaluateBinary(expression);
      case 'VariableExpr':
        return this.env.get(expression.name.lexeme);
      case 'AssignExpr':
        return this.evaluateAssign(expression);
      case 'CompoundAssignExpr':
        return this.evaluateCompoundAssign(expression);
      case 'LogicalExpr':
        return this.evaluateLogical(expression);
      case 'TernaryExpr':
        return this.isTruthy(this.evaluate(expression.condition))
          ? this.evaluate(expression.then)
          : this.evaluate(expression.else_);
      case 'CallExpr':
        return this.evaluateCall(expression);
      case 'MemberExpr':
        return this.evaluateMember(expression);
      case 'ArrayExpr':
        return this.evaluateArray(expression);
      case 'MapExpr':
        return this.evaluateMap(expression);
      case 'StringInterpExpr':
        return this.evaluateStringInterpolation(expression);
      case 'IndexExpr':
        return this.evaluateIndex(expression);
      default:
        throw new RuntimeError(
          `Unsupported expression type '${(expression as { type: string }).type}'.`,
        );
    }
  }

  private executeLet(statement: LetStmt): RuValue {
    const value = this.evaluate(statement.initializer);
    this.env.define(statement.name.lexeme, value);
    return value;
  }

  private executeConst(statement: ConstStmt): RuValue {
    const value = this.evaluate(statement.initializer);
    this.env.define(statement.name.lexeme, value, true);
    return value;
  }

  private executeIf(statement: IfStmt): RuValue {
    if (this.isTruthy(this.evaluate(statement.condition))) {
      return this.execute(statement.then);
    }

    if (statement.else_) {
      return this.execute(statement.else_);
    }

    return null;
  }

  private executeWhile(statement: WhileStmt): RuValue {
    let result: RuValue = null;
    while (this.isTruthy(this.evaluate(statement.condition))) {
      result = this.execute(statement.body);
    }
    return result;
  }

  private executeForIn(statement: ForInStmt): RuValue {
    const iterable = this.evaluate(statement.iterable);
    let result: RuValue = null;

    if (isRuArray(iterable)) {
      for (const value of iterable.elements) {
        const loopEnv = new Environment(this.env);
        loopEnv.define(statement.variable.lexeme, value);
        result = this.executeInEnvironment(statement.body, loopEnv);
      }
      return result;
    }

    if (isRuMap(iterable)) {
      for (const key of iterable.entries.keys()) {
        const loopEnv = new Environment(this.env);
        loopEnv.define(statement.variable.lexeme, key);
        result = this.executeInEnvironment(statement.body, loopEnv);
      }
      return result;
    }

    throw new RuntimeError('For-in iterable must be an array or map.', statement.location);
  }

  private executeFunctionDecl(statement: FunctionDecl): RuValue {
    const fn: RuFunction = {
      name: statement.name.lexeme,
      params: statement.params.map((param) => ({ name: param.name.lexeme })),
      body: statement.body,
      closure: this.env,
      isMethod: false,
    };

    this.env.define(statement.name.lexeme, fn, true);
    return fn;
  }

  private executeClassDecl(statement: ClassDecl): RuValue {
    let superclass: RuClass | null = null;
    if (statement.superclass) {
      const value = this.evaluate(statement.superclass);
      if (!isRuClass(value)) {
        throw new RuntimeError('Superclass must be a class.', statement.superclass.location);
      }
      superclass = value;
    }

    const methods = new Map<string, RuFunction>();
    for (const method of statement.methods) {
      methods.set(method.name.lexeme, {
        name: method.name.lexeme,
        params: method.params.map((param) => ({ name: param.name.lexeme })),
        body: method.body,
        closure: this.env,
        isMethod: true,
      });
    }

    const fields = new Map<string, null>();
    for (const field of statement.fields) {
      fields.set(field.name.lexeme, null);
    }

    const klass: RuClass = {
      name: statement.name.lexeme,
      methods,
      fields,
      superclass,
    };

    this.env.define(statement.name.lexeme, klass, true);
    return klass;
  }

  private evaluateLiteral(expression: LiteralExpr): RuValue {
    return expression.value;
  }

  private evaluateUnary(expression: UnaryExpr): RuValue {
    const value = this.evaluate(expression.operand);
    switch (expression.operator.type) {
      case TokenType.Bang:
        return !this.isTruthy(value);
      case TokenType.Minus:
        return -this.expectNumber(value, expression.operator.lexeme, expression.location);
      default:
        throw new RuntimeError(
          `Unsupported unary operator '${expression.operator.lexeme}'.`,
          expression.location,
        );
    }
  }

  private evaluateBinary(expression: BinaryExpr): RuValue {
    const left = this.evaluate(expression.left);
    const right = this.evaluate(expression.right);

    switch (expression.operator.type) {
      case TokenType.Plus:
        if (typeof left === 'number' && typeof right === 'number') {
          return left + right;
        }
        if (typeof left === 'string' || typeof right === 'string') {
          return `${this.stringify(left)}${this.stringify(right)}`;
        }
        throw new RuntimeError('Operands for + must be numbers or strings.', expression.location);
      case TokenType.Minus:
        return (
          this.expectNumber(left, expression.operator.lexeme, expression.location) -
          this.expectNumber(right, expression.operator.lexeme, expression.location)
        );
      case TokenType.Star:
        return (
          this.expectNumber(left, expression.operator.lexeme, expression.location) *
          this.expectNumber(right, expression.operator.lexeme, expression.location)
        );
      case TokenType.Slash:
        return (
          this.expectNumber(left, expression.operator.lexeme, expression.location) /
          this.expectNumber(right, expression.operator.lexeme, expression.location)
        );
      case TokenType.Percent:
        return (
          this.expectNumber(left, expression.operator.lexeme, expression.location) %
          this.expectNumber(right, expression.operator.lexeme, expression.location)
        );
      case TokenType.Greater:
        return (
          this.expectNumber(left, expression.operator.lexeme, expression.location) >
          this.expectNumber(right, expression.operator.lexeme, expression.location)
        );
      case TokenType.GreaterEqual:
        return (
          this.expectNumber(left, expression.operator.lexeme, expression.location) >=
          this.expectNumber(right, expression.operator.lexeme, expression.location)
        );
      case TokenType.Less:
        return (
          this.expectNumber(left, expression.operator.lexeme, expression.location) <
          this.expectNumber(right, expression.operator.lexeme, expression.location)
        );
      case TokenType.LessEqual:
        return (
          this.expectNumber(left, expression.operator.lexeme, expression.location) <=
          this.expectNumber(right, expression.operator.lexeme, expression.location)
        );
      case TokenType.EqualEqual:
        return this.isEqual(left, right);
      case TokenType.BangEqual:
        return !this.isEqual(left, right);
      default:
        throw new RuntimeError(
          `Unsupported binary operator '${expression.operator.lexeme}'.`,
          expression.location,
        );
    }
  }

  private evaluateAssign(expression: AssignExpr): RuValue {
    const value = this.evaluate(expression.value);
    this.env.set(expression.name.lexeme, value);
    return value;
  }

  private evaluateCompoundAssign(expression: CompoundAssignExpr): RuValue {
    const current = this.env.get(expression.name.lexeme);
    const value = this.evaluate(expression.value);
    let result: RuValue;

    switch (expression.operator.type) {
      case TokenType.PlusEqual:
        if (typeof current === 'number' && typeof value === 'number') {
          result = current + value;
        } else if (typeof current === 'string' || typeof value === 'string') {
          result = `${this.stringify(current)}${this.stringify(value)}`;
        } else {
          throw new RuntimeError('Operands for += must be numbers or strings.', expression.location);
        }
        break;
      case TokenType.MinusEqual:
        result =
          this.expectNumber(current, expression.operator.lexeme, expression.location) -
          this.expectNumber(value, expression.operator.lexeme, expression.location);
        break;
      case TokenType.StarEqual:
        result =
          this.expectNumber(current, expression.operator.lexeme, expression.location) *
          this.expectNumber(value, expression.operator.lexeme, expression.location);
        break;
      case TokenType.SlashEqual:
        result =
          this.expectNumber(current, expression.operator.lexeme, expression.location) /
          this.expectNumber(value, expression.operator.lexeme, expression.location);
        break;
      default:
        throw new RuntimeError(
          `Unsupported compound assignment operator '${expression.operator.lexeme}'.`,
          expression.location,
        );
    }

    this.env.set(expression.name.lexeme, result);
    return result;
  }

  private evaluateLogical(expression: LogicalExpr): RuValue {
    const left = this.evaluate(expression.left);

    if (expression.operator.type === TokenType.Or) {
      if (this.isTruthy(left)) {
        return left;
      }
      return this.evaluate(expression.right);
    }

    if (expression.operator.type === TokenType.And) {
      if (!this.isTruthy(left)) {
        return left;
      }
      return this.evaluate(expression.right);
    }

    throw new RuntimeError(
      `Unsupported logical operator '${expression.operator.lexeme}'.`,
      expression.location,
    );
  }

  private evaluateCall(expression: CallExpr): RuValue {
    const callee = this.evaluate(expression.callee);
    const args = expression.args.map((arg) => this.evaluate(arg));

    if (isNativeFunction(callee) || isRuFunction(callee)) {
      return this.callFunction(callee, args);
    }

    if (isRuClass(callee)) {
      const instance: RuInstance = {
        klass: callee,
        fields: new Map<string, RuValue>(),
      };

      this.populateInstanceFields(callee, instance);

      const initializer = this.findMethod(callee, 'init');
      if (initializer) {
        const boundInitializer = this.bindMethod(initializer, instance);
        this.callFunction(boundInitializer, args);
      } else if (args.length > 0) {
        throw new RuntimeError(
          `Class '${callee.name}' does not define init but received ${args.length} args.`,
          expression.location,
        );
      }

      return instance;
    }

    throw new RuntimeError('Can only call functions and classes.', expression.location);
  }

  private evaluateMember(expression: MemberExpr): RuValue {
    const object = this.evaluate(expression.object);
    const property = expression.property.lexeme;

    if (isRuInstance(object)) {
      if (object.fields.has(property)) {
        return object.fields.get(property) ?? null;
      }

      const method = this.findMethod(object.klass, property);
      if (method) {
        return this.bindMethod(method, object);
      }

      throw new RuntimeError(`Undefined property '${property}'.`, expression.location);
    }

    if (isRuMap(object)) {
      return object.entries.get(property) ?? null;
    }

    if (isRuArray(object) && property === 'length') {
      return object.elements.length;
    }

    if (typeof object === 'string' && property === 'length') {
      return object.length;
    }

    throw new RuntimeError('Only instances, maps, arrays, and strings support member access.', expression.location);
  }

  private evaluateArray(expression: ArrayExpr): RuValue {
    const elements = expression.elements.map((element) => this.evaluate(element));
    return { elements };
  }

  private evaluateMap(expression: MapExpr): RuValue {
    const entries = new Map<string, RuValue>();

    for (let i = 0; i < expression.keys.length; i += 1) {
      const key = this.mapKey(this.evaluate(expression.keys[i]));
      const value = this.evaluate(expression.values[i]);
      entries.set(key, value);
    }

    return { entries };
  }

  private evaluateStringInterpolation(expression: StringInterpExpr): RuValue {
    let result = '';

    for (const part of expression.parts) {
      if (typeof part === 'string') {
        result += this.interpolateTemplate(part);
      } else {
        result += this.stringify(this.evaluate(part));
      }
    }

    return result;
  }

  private evaluateIndex(expression: IndexExpr): RuValue {
    const object = this.evaluate(expression.object);
    const index = this.evaluate(expression.index);

    if (isRuArray(object)) {
      const i = this.expectNumber(index, '[]', expression.location);
      if (!Number.isInteger(i)) {
        throw new RuntimeError('Array index must be an integer.', expression.location);
      }
      if (i < 0 || i >= object.elements.length) {
        return null;
      }
      return object.elements[i] ?? null;
    }

    if (isRuMap(object)) {
      return object.entries.get(this.mapKey(index)) ?? null;
    }

    if (typeof object === 'string') {
      const i = this.expectNumber(index, '[]', expression.location);
      if (!Number.isInteger(i)) {
        throw new RuntimeError('String index must be an integer.', expression.location);
      }
      if (i < 0 || i >= object.length) {
        return null;
      }
      return object[i];
    }

    throw new RuntimeError('Indexing is only supported for arrays, maps, and strings.', expression.location);
  }

  private executeBlock(statements: Statement[], env: Environment): RuValue {
    const previous = this.env;
    this.env = env;

    let result: RuValue = null;
    try {
      for (const statement of statements) {
        result = this.execute(statement);
      }
      return result;
    } finally {
      this.env = previous;
    }
  }

  private executeInEnvironment(statement: Statement, env: Environment): RuValue {
    const previous = this.env;
    this.env = env;
    try {
      return this.execute(statement);
    } finally {
      this.env = previous;
    }
  }

  private populateInstanceFields(klass: RuClass, instance: RuInstance): void {
    if (klass.superclass) {
      this.populateInstanceFields(klass.superclass, instance);
    }

    for (const fieldName of klass.fields.keys()) {
      instance.fields.set(fieldName, null);
    }
  }

  private findMethod(klass: RuClass, name: string): RuFunction | null {
    if (klass.methods.has(name)) {
      return klass.methods.get(name) as RuFunction;
    }
    return klass.superclass ? this.findMethod(klass.superclass, name) : null;
  }

  private bindMethod(method: RuFunction, instance: RuInstance): RuFunction {
    const boundEnv = new Environment(method.closure as Environment);
    boundEnv.define('self', instance, true);
    return {
      ...method,
      closure: boundEnv,
      isMethod: true,
    };
  }

  private checkArity(name: string, expected: number, actual: number): void {
    if (expected < 0) {
      return;
    }

    if (expected !== actual) {
      throw new RuntimeError(`Function '${name}' expected ${expected} args, got ${actual}.`);
    }
  }

  private expectNumber(value: RuValue, operator?: string, location?: { line: number; col: number }): number {
    if (typeof value === 'number') {
      return value;
    }
    const suffix = operator ? ` for '${operator}'` : '';
    throw new RuntimeError(`Expected number${suffix}.`, location);
  }

  private isEqual(left: RuValue, right: RuValue): boolean {
    return left === right;
  }

  private mapKey(value: RuValue): string {
    if (typeof value === 'string') {
      return value;
    }
    if (value === null) {
      return 'nil';
    }
    return this.stringify(value);
  }

  private interpolateTemplate(template: string): string {
    let result = '';
    let i = 0;

    while (i < template.length) {
      if (template[i] === '$' && template[i + 1] === '{') {
        const start = i + 2;
        let cursor = start;
        let depth = 1;

        while (cursor < template.length && depth > 0) {
          const ch = template[cursor];
          if (ch === '{') {
            depth += 1;
          } else if (ch === '}') {
            depth -= 1;
          }
          cursor += 1;
        }

        if (depth !== 0) {
          throw new RuntimeError('Unterminated string interpolation.');
        }

        const inner = template.slice(start, cursor - 1).trim();
        if (inner.length > 0) {
          result += this.stringify(this.evaluateInterpolatedExpression(inner));
        }

        i = cursor;
        continue;
      }

      result += template[i];
      i += 1;
    }

    return result;
  }

  private evaluateInterpolatedExpression(source: string): RuValue {
    const program = parse(source);
    let value: RuValue = null;
    for (const statement of program.body) {
      value = this.execute(statement);
    }
    return value;
  }

  private isTruthy(value: RuValue): boolean {
    return value !== false && value !== null;
  }

  private stringify(value: RuValue): string {
    if (value === null) {
      return 'nil';
    }

    if (typeof value === 'string') {
      return value;
    }

    if (typeof value === 'number') {
      return Number.isFinite(value) ? `${value}` : 'nil';
    }

    if (typeof value === 'boolean') {
      return value ? 'true' : 'false';
    }

    if (isRuArray(value)) {
      return `[${value.elements.map((item) => this.stringify(item)).join(', ')}]`;
    }

    if (isRuMap(value)) {
      const pairs: string[] = [];
      for (const [key, entryValue] of value.entries.entries()) {
        pairs.push(`${key}: ${this.stringify(entryValue)}`);
      }
      return `{${pairs.join(', ')}}`;
    }

    if (isNativeFunction(value)) {
      return `<native ${value.name}>`;
    }

    if (isRuFunction(value)) {
      return `<fn ${value.name ?? 'anonymous'}>`;
    }

    if (isRuClass(value)) {
      return `<class ${value.name}>`;
    }

    if (isRuInstance(value)) {
      return `<instance ${value.klass.name}>`;
    }

    return String(value);
  }
}

export function interpret(source: string): RuValue {
  const program = parse(source);
  const interp = new Interpreter();
  return interp.interpret(program);
}
