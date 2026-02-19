import { describe, expect, it } from 'vitest';

import type {
  BinaryExpr,
  ClassDecl,
  CompoundAssignExpr,
  ForInStmt,
  FunctionDecl,
  IfStmt,
  IndexExpr,
  MemberExpr,
  WhileStmt,
} from '../shared/ast';
import { tokenize } from '../lang/lexer';
import { parse, Parser } from '../lang/parser';

describe('parser', () => {
  it('parses literals', () => {
    const program = parse('42; "hi"; true; false; nil;');
    expect(program.body).toHaveLength(5);
    expect(program.body[0].type).toBe('ExpressionStmt');
    if (program.body[0].type === 'ExpressionStmt') {
      expect(program.body[0].expression.type).toBe('LiteralExpr');
      if (program.body[0].expression.type === 'LiteralExpr') {
        expect(program.body[0].expression.value).toBe(42);
      }
    }
  });

  it('parses binary expressions with precedence', () => {
    const program = parse('1 + 2 * 3;');
    expect(program.body[0].type).toBe('ExpressionStmt');
    if (program.body[0].type !== 'ExpressionStmt') return;
    const expr = program.body[0].expression as BinaryExpr;
    expect(expr.type).toBe('BinaryExpr');
    expect(expr.operator.lexeme).toBe('+');
    expect(expr.right.type).toBe('BinaryExpr');
    if (expr.right.type === 'BinaryExpr') {
      expect(expr.right.operator.lexeme).toBe('*');
    }
  });

  it('parses unary expressions', () => {
    const program = parse('-x; !x;');
    expect(program.body).toHaveLength(2);
    expect(program.body[0].type).toBe('ExpressionStmt');
    expect(program.body[1].type).toBe('ExpressionStmt');
    if (program.body[0].type === 'ExpressionStmt') {
      expect(program.body[0].expression.type).toBe('UnaryExpr');
    }
    if (program.body[1].type === 'ExpressionStmt') {
      expect(program.body[1].expression.type).toBe('UnaryExpr');
    }
  });

  it('parses let and const declarations', () => {
    const program = parse('let x = 5; const y = 10;');
    expect(program.body[0].type).toBe('LetStmt');
    expect(program.body[1].type).toBe('ConstStmt');
  });

  it('parses function declarations', () => {
    const program = parse('fn add(a, b) { return a + b; }');
    expect(program.body[0].type).toBe('FunctionDecl');
    const decl = program.body[0] as FunctionDecl;
    expect(decl.name.lexeme).toBe('add');
    expect(decl.params).toHaveLength(2);
    expect(decl.body.type).toBe('BlockStmt');
  });

  it('parses if with else', () => {
    const program = parse('if (true) { 1; } else { 2; }');
    expect(program.body[0].type).toBe('IfStmt');
    const stmt = program.body[0] as IfStmt;
    expect(stmt.else_).toBeDefined();
  });

  it('parses while loops', () => {
    const program = parse('while (true) { 1; }');
    expect(program.body[0].type).toBe('WhileStmt');
    const stmt = program.body[0] as WhileStmt;
    expect(stmt.body.type).toBe('BlockStmt');
  });

  it('parses for-in loops', () => {
    const program = parse('for item in items { item; }');
    expect(program.body[0].type).toBe('ForInStmt');
    const stmt = program.body[0] as ForInStmt;
    expect(stmt.variable.lexeme).toBe('item');
  });

  it('parses class declarations with fields and methods', () => {
    const program = parse(`
class User {
  name: String;
  fn greet(msg) { return msg; }
}
`);
    expect(program.body[0].type).toBe('ClassDecl');
    const decl = program.body[0] as ClassDecl;
    expect(decl.fields).toHaveLength(1);
    expect(decl.methods).toHaveLength(1);
    expect(decl.methods[0].name.lexeme).toBe('greet');
  });

  it('parses array literals', () => {
    const program = parse('[1, 2, 3];');
    expect(program.body[0].type).toBe('ExpressionStmt');
    if (program.body[0].type === 'ExpressionStmt') {
      expect(program.body[0].expression.type).toBe('ArrayExpr');
    }
  });

  it('parses map literals', () => {
    const program = parse('{"key": "value"};');
    expect(program.body[0].type).toBe('ExpressionStmt');
    if (program.body[0].type === 'ExpressionStmt') {
      expect(program.body[0].expression.type).toBe('MapExpr');
    }
  });

  it('parses function calls', () => {
    const program = parse('foo(1, 2);');
    expect(program.body[0].type).toBe('ExpressionStmt');
    if (program.body[0].type === 'ExpressionStmt') {
      expect(program.body[0].expression.type).toBe('CallExpr');
    }
  });

  it('parses member access', () => {
    const program = parse('obj.field;');
    expect(program.body[0].type).toBe('ExpressionStmt');
    if (program.body[0].type !== 'ExpressionStmt') return;
    const expr = program.body[0].expression as MemberExpr;
    expect(expr.type).toBe('MemberExpr');
    expect(expr.property.lexeme).toBe('field');
  });

  it('parses index access', () => {
    const program = parse('arr[0];');
    expect(program.body[0].type).toBe('ExpressionStmt');
    if (program.body[0].type !== 'ExpressionStmt') return;
    const expr = program.body[0].expression as IndexExpr;
    expect(expr.type).toBe('IndexExpr');
  });

  it('parses assignment and compound assignment', () => {
    const program = parse('x = 5; x += 5;');
    expect(program.body[0].type).toBe('ExpressionStmt');
    expect(program.body[1].type).toBe('ExpressionStmt');
    if (program.body[1].type === 'ExpressionStmt') {
      const expr = program.body[1].expression as CompoundAssignExpr;
      expect(expr.type).toBe('CompoundAssignExpr');
      expect(expr.operator.lexeme).toBe('+=');
    }
  });

  it("recovers from parse errors and doesn't crash", () => {
    const parser = new Parser(tokenize('let x = ;\nconst y = 10;'));
    const program = parser.parse();
    expect(parser.errors.length).toBeGreaterThan(0);
    expect(program.body.some((node) => node.type === 'ConstStmt')).toBe(true);
  });
});
