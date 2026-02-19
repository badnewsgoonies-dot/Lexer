import { describe, it, expect } from 'vitest';
import { format } from '../tools/formatter';
import { interpret } from '../lang/interpreter';

describe('formatter', () => {
  it('formats let declarations', () => {
    expect(format('let   x=5')).toBe('let x = 5\n');
  });

  it('formats function declarations', () => {
    const input = 'fn  add(a,b){return a+b}';
    const output = format(input);
    expect(output).toBe('fn add(a, b) {\n  return a + b\n}\n');
  });

  it('preserves semantics after formatting', () => {
    const source = `
let x = 1 + 2 * 3
x
`;
    expect(interpret(format(source))).toBe(interpret(source));
  });

  it('handles if/else blocks', () => {
    const output = format('if true{1}else{2}');
    expect(output).toContain('if (true) {');
    expect(output).toContain('} else {');
  });

  it('handles class declarations', () => {
    const output = format('class Box { value: Number fn get() { return self.value } }');
    expect(output).toContain('class Box {');
    expect(output).toContain('fn get() {');
  });
});
