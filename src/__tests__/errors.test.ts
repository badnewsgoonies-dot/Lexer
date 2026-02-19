import { describe, expect, it } from 'vitest';

import { LexError, ParseError, RuError, RuntimeError } from '../shared/errors';

describe('errors', () => {
  it('RuError stores message and location', () => {
    const error = new RuError('base error', { line: 2, col: 5 });
    expect(error.message).toBe('base error');
    expect(error.location).toEqual({ line: 2, col: 5 });
  });

  it('LexError formats correctly', () => {
    const error = new LexError('bad token', { line: 1, col: 3 });
    expect(error.format()).toBe('LexError: bad token at line 1, col 3');
  });

  it('ParseError formats correctly', () => {
    const error = new ParseError('unexpected token', { line: 4, col: 9 });
    expect(error.format()).toBe('ParseError: unexpected token at line 4, col 9');
  });

  it('RuntimeError formats correctly', () => {
    const error = new RuntimeError('undefined variable', { line: 7, col: 1 });
    expect(error.format()).toBe('RuntimeError: undefined variable at line 7, col 1');
  });

  it('formats errors without location', () => {
    const error = new ParseError('no location');
    expect(error.format()).toBe('ParseError: no location');
  });
});
