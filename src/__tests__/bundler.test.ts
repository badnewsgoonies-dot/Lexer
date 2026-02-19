import { describe, it, expect } from 'vitest';
import { bundle } from '../tools/bundler';

describe('bundler', () => {
  it('bundles a single module with no imports', () => {
    const result = bundle('let x = 1\nx');
    expect(result.errors).toEqual([]);
    expect(result.modules).toEqual(['<entry>']);
    expect(result.output).toContain('let x = 1');
  });

  it('resolves imports using resolver function', () => {
    const source = 'import foo from "foo"\nlet value = foo';
    const result = bundle(source, (name) => {
      if (name === 'foo') {
        return 'let foo = 42';
      }
      return null;
    });

    expect(result.errors).toEqual([]);
    expect(result.modules).toEqual(['foo', '<entry>']);
    expect(result.output).toContain('// Module: foo');
    expect(result.output).toContain('let foo = 42');
  });

  it('detects circular dependencies', () => {
    const source = 'import a from "a"\nlet entry = a';
    const result = bundle(source, (name) => {
      if (name === 'a') {
        return 'import b from "b"\nlet a = b';
      }
      if (name === 'b') {
        return 'import a from "a"\nlet b = a';
      }
      return null;
    });

    expect(result.errors.some((error) => error.includes('Circular dependency detected'))).toBe(true);
  });
});
