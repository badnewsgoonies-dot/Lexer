import { describe, it, expect } from 'vitest';
import { interpret } from '../lang/interpreter';

describe('stdlib', () => {
  it('math functions', () => {
    expect(interpret('abs(-5)')).toBe(5);
    expect(interpret('floor(3.7)')).toBe(3);
    expect(interpret('ceil(3.2)')).toBe(4);
    expect(interpret('round(3.5)')).toBe(4);
    expect(interpret('sqrt(16)')).toBe(4);
    expect(interpret('min(3, 7)')).toBe(3);
    expect(interpret('max(3, 7)')).toBe(7);
    expect(interpret('pow(2, 8)')).toBe(256);
  });

  it('string functions', () => {
    expect(interpret('len("hello")')).toBe(5);
    expect(interpret('upper("hello")')).toBe('HELLO');
    expect(interpret('lower("HELLO")')).toBe('hello');
    expect(interpret('trim("  hi  ")')).toBe('hi');
    expect(interpret('contains("hello", "ell")')).toBe(true);
    expect(interpret('startsWith("hello", "hel")')).toBe(true);
    expect(interpret('endsWith("hello", "llo")')).toBe(true);
  });

  it('type functions', () => {
    expect(interpret('type_of(42)')).toBe('number');
    expect(interpret('type_of("hi")')).toBe('string');
    expect(interpret('is_nil(nil)')).toBe(true);
    expect(interpret('is_number(42)')).toBe(true);
    expect(interpret('to_string(42)')).toBe('42');
  });

  it('array functions', () => {
    expect(interpret('length([1, 2, 3])')).toBe(3);
    expect(
      interpret(`
let a = [1, 2]
push(a, 3)
length(a)
`),
    ).toBe(3);
    expect(interpret('includes([1, 2, 3], 2)')).toBe(true);
  });

  it('map functions', () => {
    expect(interpret('size({"a": 1, "b": 2})')).toBe(2);
    expect(interpret('has({"a": 1}, "a")')).toBe(true);
  });

  it('io functions do not throw', () => {
    expect(() => interpret('println("test")')).not.toThrow();
  });
});
