import { describe, expect, it } from 'vitest';

import { RuntimeError } from '../shared/errors';
import { Environment } from '../lang/environment';

describe('environment', () => {
  it('defines and gets variables', () => {
    const env = new Environment();
    env.define('x', 42);
    expect(env.get('x')).toBe(42);
  });

  it('sets existing variables', () => {
    const env = new Environment();
    env.define('x', 1);
    env.set('x', 2);
    expect(env.get('x')).toBe(2);
  });

  it('throws when getting undefined variable', () => {
    const env = new Environment();
    expect(() => env.get('missing')).toThrow(RuntimeError);
  });

  it('looks up variables in parent scope', () => {
    const parent = new Environment();
    parent.define('x', 100);
    const child = new Environment(parent);
    expect(child.get('x')).toBe(100);
  });

  it('sets variables in parent scope', () => {
    const parent = new Environment();
    parent.define('x', 10);
    const child = new Environment(parent);
    child.set('x', 20);
    expect(parent.get('x')).toBe(20);
  });

  it("doesn't allow constant reassignment", () => {
    const env = new Environment();
    env.define('x', 1, true);
    expect(() => env.set('x', 2)).toThrow(RuntimeError);
  });

  it('checks has() across scope chain', () => {
    const parent = new Environment();
    parent.define('x', 1);
    const child = new Environment(parent);
    child.define('y', 2);
    expect(child.has('x')).toBe(true);
    expect(child.has('y')).toBe(true);
    expect(child.has('z')).toBe(false);
  });

  it('supports nested scopes and getAt with depth', () => {
    const global = new Environment();
    global.define('a', 1);
    const level1 = new Environment(global);
    level1.define('b', 2);
    const level2 = new Environment(level1);
    level2.define('c', 3);
    const level3 = new Environment(level2);

    expect(level3.get('a')).toBe(1);
    expect(level3.get('b')).toBe(2);
    expect(level3.get('c')).toBe(3);
    expect(level3.getAt(3, 'a')).toBe(1);
    expect(level3.getAt(2, 'b')).toBe(2);
    expect(level3.getAt(1, 'c')).toBe(3);
  });
});
