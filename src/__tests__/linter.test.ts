import { describe, it, expect } from 'vitest';
import { lint } from '../tools/linter';

describe('linter', () => {
  it('detects unused variables', () => {
    const diagnostics = lint('let x = 5\n10');
    expect(diagnostics.some((d) => d.message.includes("Unused variable 'x'"))).toBe(true);
  });

  it('does not report used variables as unused', () => {
    const diagnostics = lint('let x = 5\nx');
    expect(diagnostics.some((d) => d.message.includes("Unused variable 'x'"))).toBe(false);
  });

  it('detects unreachable code', () => {
    const diagnostics = lint('fn foo() {\nreturn 1\nlet x = 2\n}');
    expect(diagnostics.some((d) => d.message.includes('Unreachable code'))).toBe(true);
  });

  it('detects shadowed variables', () => {
    const diagnostics = lint('let x = 1\n{ let x = 2 }');
    expect(diagnostics.some((d) => d.message.includes("Shadowed variable 'x'"))).toBe(true);
  });
});
