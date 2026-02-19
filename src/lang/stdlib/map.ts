import type { Environment } from '../environment.js';
import type { NativeFunction, RuArray, RuMap, RuValue } from '../../shared/values.js';

function toMapKey(value: RuValue): string {
  if (typeof value === 'string') return value;
  if (value === null) return 'nil';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return String(value);
}

export function registerMapStdlib(env: Environment): void {
  const fns: Array<[string, number, (...args: RuValue[]) => RuValue]> = [
    ['keys', 1, (m) => ({ elements: [...(m as RuMap).entries.keys()] } as RuArray)],
    ['values_map', 1, (m) => ({ elements: [...(m as RuMap).entries.values()] } as RuArray)],
    [
      'entries',
      1,
      (m) =>
        ({
          elements: [...(m as RuMap).entries.entries()].map(
            ([key, value]) => ({ elements: [key, value] }) as RuArray,
          ),
        } as RuArray),
    ],
    ['has', 2, (m, key) => (m as RuMap).entries.has(toMapKey(key))],
    ['delete_key', 2, (m, key) => (m as RuMap).entries.delete(toMapKey(key))],
    [
      'merge',
      2,
      (a, b) =>
        ({
          entries: new Map<string, RuValue>([
            ...(a as RuMap).entries.entries(),
            ...(b as RuMap).entries.entries(),
          ]),
        } as RuMap),
    ],
    ['size', 1, (m) => (m as RuMap).entries.size],
  ];

  for (const [name, arity, call] of fns) {
    env.define(name, { name, arity, call } as NativeFunction);
  }
}
