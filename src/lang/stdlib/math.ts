import type { Environment } from '../environment.js';
import type { NativeFunction, RuValue } from '../../shared/values.js';

export function registerMathStdlib(env: Environment): void {
  const fns: Array<[string, number, (...args: RuValue[]) => RuValue]> = [
    ['abs', 1, (n) => Math.abs(n as number)],
    ['floor', 1, (n) => Math.floor(n as number)],
    ['ceil', 1, (n) => Math.ceil(n as number)],
    ['round', 1, (n) => Math.round(n as number)],
    ['sqrt', 1, (n) => Math.sqrt(n as number)],
    ['min', 2, (a, b) => Math.min(a as number, b as number)],
    ['max', 2, (a, b) => Math.max(a as number, b as number)],
    ['pow', 2, (a, b) => Math.pow(a as number, b as number)],
    ['random', 0, () => Math.random()],
  ];

  for (const [name, arity, call] of fns) {
    env.define(name, { name, arity, call } as NativeFunction);
  }
}
