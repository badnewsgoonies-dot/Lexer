import { describe, expect, it } from 'vitest';

import { LexError } from '../shared/errors';
import { TokenType } from '../shared/tokens';
import { tokenize } from '../lang/lexer';

function typesOf(source: string): TokenType[] {
  return tokenize(source).map((token) => token.type);
}

describe('lexer', () => {
  it('tokenizes integers and floats', () => {
    const tokens = tokenize('42 3.14');
    expect(tokens[0].type).toBe(TokenType.Number);
    expect(tokens[0].literal).toBe(42);
    expect(tokens[1].type).toBe(TokenType.Number);
    expect(tokens[1].literal).toBe(3.14);
  });

  it('tokenizes strings, escapes, and interpolation', () => {
    const tokens = tokenize('"hello" "a\\n\\t\\\\\\\"" "hi ${name}"');
    expect(tokens[0].type).toBe(TokenType.String);
    expect(tokens[0].literal).toBe('hello');
    expect(tokens[1].type).toBe(TokenType.String);
    expect(tokens[1].literal).toBe('a\n\t\\"');
    expect(tokens[2].type).toBe(TokenType.StringInterp);
    expect(tokens[2].literal).toContain('${name}');
  });

  it('tokenizes operators', () => {
    const types = typesOf('+ - * / % = == != < <= > >= ! && || += -= *= /= -> .. ?');
    expect(types).toEqual([
      TokenType.Plus,
      TokenType.Minus,
      TokenType.Star,
      TokenType.Slash,
      TokenType.Percent,
      TokenType.Equal,
      TokenType.EqualEqual,
      TokenType.BangEqual,
      TokenType.Less,
      TokenType.LessEqual,
      TokenType.Greater,
      TokenType.GreaterEqual,
      TokenType.Bang,
      TokenType.And,
      TokenType.Or,
      TokenType.PlusEqual,
      TokenType.MinusEqual,
      TokenType.StarEqual,
      TokenType.SlashEqual,
      TokenType.Arrow,
      TokenType.DotDot,
      TokenType.Question,
      TokenType.EOF,
    ]);
  });

  it('tokenizes all keywords', () => {
    const types = typesOf(
      'let const fn return if else while for in class self import from export describe it expect range true false nil',
    );
    expect(types).toEqual([
      TokenType.Let,
      TokenType.Const,
      TokenType.Fn,
      TokenType.Return,
      TokenType.If,
      TokenType.Else,
      TokenType.While,
      TokenType.For,
      TokenType.In,
      TokenType.Class,
      TokenType.Self,
      TokenType.Import,
      TokenType.From,
      TokenType.Export,
      TokenType.Describe,
      TokenType.It,
      TokenType.Expect,
      TokenType.Range,
      TokenType.True,
      TokenType.False,
      TokenType.Nil,
      TokenType.EOF,
    ]);
  });

  it('ignores line and block comments', () => {
    const types = typesOf('let x = 1; // comment\n/* block */ const y = 2;');
    expect(types).toEqual([
      TokenType.Let,
      TokenType.Identifier,
      TokenType.Equal,
      TokenType.Number,
      TokenType.Semicolon,
      TokenType.Newline,
      TokenType.Const,
      TokenType.Identifier,
      TokenType.Equal,
      TokenType.Number,
      TokenType.Semicolon,
      TokenType.EOF,
    ]);
  });

  it('tokenizes a combined program', () => {
    const source = `
let x = 10
const y = x + 2 * 3
if (y >= 16) { y }
`;
    const types = typesOf(source);
    expect(types).toContain(TokenType.Let);
    expect(types).toContain(TokenType.Const);
    expect(types).toContain(TokenType.If);
    expect(types).toContain(TokenType.Star);
    expect(types[types.length - 1]).toBe(TokenType.EOF);
  });

  it('throws on unterminated string', () => {
    expect(() => tokenize('"unterminated')).toThrow(LexError);
  });

  it('throws on unexpected character', () => {
    expect(() => tokenize('@')).toThrow(LexError);
  });
});
