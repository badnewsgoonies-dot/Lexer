import { describe, it, expect } from 'vitest';
import { interpret } from '../lang/interpreter';

describe('integration', () => {
  it('fibonacci', () => {
    const source = `
fn fib(n) {
  if (n <= 1) { return n }
  return fib(n - 1) + fib(n - 2)
}
fib(10)
`;
    expect(interpret(source)).toBe(55);
  });

  it('factorial', () => {
    const source = `
fn fact(n) {
  if (n <= 1) { return 1 }
  return n * fact(n - 1)
}
fact(10)
`;
    expect(interpret(source)).toBe(3628800);
  });

  it('fizzbuzz collects 15 items', () => {
    const source = `
let out = []
let i = 1
while (i <= 15) {
  if (i % 15 == 0) {
    push(out, "FizzBuzz")
  } else {
    if (i % 3 == 0) {
      push(out, "Fizz")
    } else {
      if (i % 5 == 0) {
        push(out, "Buzz")
      } else {
        push(out, i)
      }
    }
  }
  i = i + 1
}
length(out)
`;
    expect(interpret(source)).toBe(15);
  });

  it('counter class', () => {
    const source = `
let count = 0
class Counter {
  fn init() { count = 0 }
  fn increment() { count = count + 1 }
  fn get() { return count }
}
let c = Counter()
c.increment()
c.increment()
c.increment()
c.get()
`;
    expect(interpret(source)).toBe(3);
  });

  it('nested closures make_adder', () => {
    const source = `
fn make_adder(n) {
  fn add(x) { return x + n }
  return add
}
let add5 = make_adder(5)
let add10 = make_adder(10)
add5(3) + add10(3)
`;
    expect(interpret(source)).toBe(21);
  });
});
