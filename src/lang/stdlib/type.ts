import type { Environment } from '../environment.js';
import type {
  NativeFunction,
  RuArray,
  RuClass,
  RuFunction,
  RuInstance,
  RuMap,
  RuValue,
} from '../../shared/values.js';

function isNativeFunction(value: RuValue): value is NativeFunction {
  return typeof value === 'object' && value !== null && 'call' in value && 'arity' in value;
}

function isRuFunction(value: RuValue): value is RuFunction {
  return (
    typeof value === 'object' &&
    value !== null &&
    'params' in value &&
    'body' in value &&
    'closure' in value &&
    'isMethod' in value
  );
}

function isRuClass(value: RuValue): value is RuClass {
  return typeof value === 'object' && value !== null && 'methods' in value && 'superclass' in value;
}

function isRuInstance(value: RuValue): value is RuInstance {
  return typeof value === 'object' && value !== null && 'klass' in value && 'fields' in value;
}

function isRuArray(value: RuValue): value is RuArray {
  return typeof value === 'object' && value !== null && 'elements' in value;
}

function isRuMap(value: RuValue): value is RuMap {
  return typeof value === 'object' && value !== null && 'entries' in value;
}

function stringify(value: RuValue): string {
  if (value === null) return 'nil';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return `${value}`;
  if (typeof value === 'string') return value;
  if (isRuArray(value)) return `[${value.elements.map(stringify).join(', ')}]`;
  if (isRuMap(value)) return `{${[...value.entries.entries()].map(([k, v]) => `${k}: ${stringify(v)}`).join(', ')}}`;
  if (isNativeFunction(value)) return `<native ${value.name}>`;
  if (isRuFunction(value)) return `<fn ${value.name ?? 'anonymous'}>`;
  if (isRuClass(value)) return `<class ${value.name}>`;
  if (isRuInstance(value)) return `<instance ${value.klass.name}>`;
  return String(value);
}

function typeOf(value: RuValue): string {
  if (value === null) return 'nil';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'string') return 'string';
  if (typeof value === 'boolean') return 'boolean';
  if (isRuArray(value)) return 'array';
  if (isRuMap(value)) return 'map';
  if (isNativeFunction(value) || isRuFunction(value)) return 'function';
  if (isRuClass(value)) return 'class';
  if (isRuInstance(value)) return 'instance';
  return 'unknown';
}

export function registerTypeStdlib(env: Environment): void {
  const fns: Array<[string, number, (...args: RuValue[]) => RuValue]> = [
    ['type_of', 1, (v) => typeOf(v)],
    ['to_string', 1, (v) => stringify(v)],
    ['to_number', 1, (v) => Number(v as number | string | boolean | null)],
    ['is_nil', 1, (v) => v === null],
    ['is_number', 1, (v) => typeof v === 'number'],
    ['is_string', 1, (v) => typeof v === 'string'],
    ['is_array', 1, (v) => isRuArray(v)],
    ['is_map', 1, (v) => isRuMap(v)],
  ];

  for (const [name, arity, call] of fns) {
    env.define(name, { name, arity, call } as NativeFunction);
  }
}
