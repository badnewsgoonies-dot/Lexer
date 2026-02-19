import type { Environment } from '../environment.js';
import type { NativeFunction, RuArray, RuValue } from '../../shared/values.js';

function asString(value: RuValue): string {
  if (value === null) return 'nil';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return String(value);
}

function isRuArray(value: RuValue): value is RuArray {
  return typeof value === 'object' && value !== null && 'elements' in value;
}

export function registerStringStdlib(env: Environment): void {
  const fns: Array<[string, number, (...args: RuValue[]) => RuValue]> = [
    ['len', 1, (s) => asString(s).length],
    ['split', 2, (s, delim) => ({ elements: asString(s).split(asString(delim)) } as RuArray)],
    ['join', 2, (arr, delim) => (arr as RuArray).elements.map(asString).join(asString(delim))],
    ['trim', 1, (s) => asString(s).trim()],
    ['upper', 1, (s) => asString(s).toUpperCase()],
    ['lower', 1, (s) => asString(s).toLowerCase()],
    ['replace', 3, (s, search, replacement) => asString(s).replace(asString(search), asString(replacement))],
    ['contains', 2, (s, sub) => asString(s).includes(asString(sub))],
    ['startsWith', 2, (s, prefix) => asString(s).startsWith(asString(prefix))],
    ['endsWith', 2, (s, suffix) => asString(s).endsWith(asString(suffix))],
    [
      'slice',
      -1,
      (value, start, end) => {
        const startIndex = Number(start);
        const endIndex = end === undefined ? undefined : Number(end);

        if (isRuArray(value)) {
          return {
            elements:
              endIndex === undefined
                ? value.elements.slice(startIndex)
                : value.elements.slice(startIndex, endIndex),
          } as RuArray;
        }

        const text = asString(value);
        return endIndex === undefined ? text.slice(startIndex) : text.slice(startIndex, endIndex);
      },
    ],
    [
      'indexOf',
      2,
      (value, search) => {
        if (isRuArray(value)) {
          return value.elements.indexOf(search);
        }
        return asString(value).indexOf(asString(search));
      },
    ],
  ];

  for (const [name, arity, call] of fns) {
    env.define(name, { name, arity, call } as NativeFunction);
  }
}
