import { describe, it, expect } from 'vitest';
import { interpret } from '../lang/interpreter';

describe('interpreter', () => {
  it('arithmetic', () => {
    expect(interpret('1 + 2')).toBe(3);
  });

  it('subtraction', () => {
    expect(interpret('10 - 3')).toBe(7);
  });

  it('multiplication', () => {
    expect(interpret('4 * 5')).toBe(20);
  });

  it('division', () => {
    expect(interpret('10 / 2')).toBe(5);
  });

  it('modulo', () => {
    expect(interpret('10 % 3')).toBe(1);
  });

  it('order of operations', () => {
    expect(interpret('2 + 3 * 4')).toBe(14);
  });

  it('string concatenation', () => {
    expect(interpret('"hello" + " world"')).toBe('hello world');
  });

  it('let variable', () => {
    expect(interpret('let x = 42\nx')).toBe(42);
  });

  it('const variable', () => {
    expect(interpret('const PI = 3.14\nPI')).toBe(3.14);
  });

  it('block scoping', () => {
    expect(interpret('let x = 1\n{ let x = 2 }\nx')).toBe(1);
  });

  it('function declaration and call', () => {
    expect(interpret('fn add(a, b) { return a + b }\nadd(3, 4)')).toBe(7);
  });

  it('closure', () => {
    const source = `
fn make() {
  let n = 10
  fn get() { return n }
  return get
}
let g = make()
g()
`;
    expect(interpret(source)).toBe(10);
  });

  it('if true branch', () => {
    const source = `
let x = 0
if true { x = 1 } else { x = 2 }
x
`;
    expect(interpret(source)).toBe(1);
  });

  it('while loop', () => {
    const source = `
let sum = 0
let i = 0
while (i < 5) {
  sum = sum + i
  i = i + 1
}
sum
`;
    expect(interpret(source)).toBe(10);
  });

  it('for-in loop', () => {
    const source = `
let sum = 0
for x in [1, 2, 3] {
  sum = sum + x
}
sum
`;
    expect(interpret(source)).toBe(6);
  });

  it('array literal', () => {
    const result = interpret('[1, 2, 3]') as { elements: unknown[] };
    expect(result.elements).toEqual([1, 2, 3]);
  });

  it('map literal', () => {
    const result = interpret('{"key": 99}') as { entries: Map<string, unknown> };
    expect(result.entries.get('key')).toBe(99);
  });

  it('index expression array', () => {
    expect(interpret('let a = [10, 20, 30]\na[1]')).toBe(20);
  });

  it('index expression map', () => {
    expect(interpret('let m = {"key": 99}\nm["key"]')).toBe(99);
  });

  it('logical and', () => {
    expect(interpret('true && false')).toBe(false);
  });

  it('logical or', () => {
    expect(interpret('false || true')).toBe(true);
  });

  it('unary minus', () => {
    expect(interpret('-5')).toBe(-5);
  });

  it('unary not', () => {
    expect(interpret('!true')).toBe(false);
  });

  it('ternary', () => {
    expect(interpret('true ? 1 : 2')).toBe(1);
  });

  it('class with methods', () => {
    const source = `
class Greeter {
  fn init(name) { name }
  fn greet() { return "World" }
}
let g = Greeter("World")
g.greet()
`;
    expect(interpret(source)).toBe('World');
  });

  it('compound assignment', () => {
    expect(interpret('let x = 10\nx += 5\nx')).toBe(15);
  });

  it('comparison operators', () => {
    expect(interpret('3 > 2')).toBe(true);
    expect(interpret('2 >= 2')).toBe(true);
    expect(interpret('1 < 2')).toBe(true);
    expect(interpret('2 <= 2')).toBe(true);
  });

  it('equality', () => {
    expect(interpret('1 == 1')).toBe(true);
    expect(interpret('1 != 2')).toBe(true);
  });

  it('nested function calls', () => {
    const source = `
fn double(x) { return x * 2 }
fn add1(x) { return x + 1 }
add1(double(5))
`;
    expect(interpret(source)).toBe(11);
  });
});
