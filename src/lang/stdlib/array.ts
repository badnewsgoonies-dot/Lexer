import type { Environment } from '../environment.js';
import type { NativeFunction, RuArray, RuFunction, RuValue } from '../../shared/values.js';

type CallableInterpreter = {
  callFunction: (fn: RuFunction | NativeFunction, args: RuValue[]) => RuValue;
};

export function registerArrayStdlib(env: Environment, _interpreter?: CallableInterpreter): void {
  const fns: Array<[string, number, (...args: RuValue[]) => RuValue]> = [
    [
      'push',
      2,
      (arr, value) => {
        (arr as RuArray).elements.push(value);
        return arr;
      },
    ],
    ['pop', 1, (arr) => (arr as RuArray).elements.pop() ?? null],
    ['length', 1, (arr) => (arr as RuArray).elements.length],
    ['includes', 2, (arr, value) => (arr as RuArray).elements.includes(value)],
    ['indexOf', 2, (arr, value) => (arr as RuArray).elements.indexOf(value)],
    [
      'reverse_arr',
      1,
      (arr) => {
        (arr as RuArray).elements.reverse();
        return arr;
      },
    ],
    [
      'concat_arr',
      2,
      (a, b) => ({
        elements: [...(a as RuArray).elements, ...(b as RuArray).elements],
      } as RuArray),
    ],
  ];

  for (const [name, arity, call] of fns) {
    env.define(name, { name, arity, call } as NativeFunction);
  }
}
