import type { Environment } from '../environment.js';
import type { NativeFunction, RuArray, RuClass, RuFunction, RuInstance, RuMap, RuValue } from '../../shared/values.js';

function isNativeFunction(value: RuValue): value is NativeFunction {
  return typeof value === 'object' && value !== null && 'call' in value && 'arity' in value;
}

function isRuFunction(value: RuValue): value is RuFunction {
  return (
    typeof value === 'object' &&
    value !== null &&
    'params' in value &&
    'body' in value &&
    'closure' in value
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
  if (typeof value === 'number') return `${value}`;
  if (typeof value === 'string') return value;
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (isRuArray(value)) {
    return `[${value.elements.map(stringify).join(', ')}]`;
  }
  if (isRuMap(value)) {
    const pairs: string[] = [];
    for (const [key, entry] of value.entries.entries()) {
      pairs.push(`${key}: ${stringify(entry)}`);
    }
    return `{${pairs.join(', ')}}`;
  }
  if (isNativeFunction(value)) return `<native ${value.name}>`;
  if (isRuFunction(value)) return `<fn ${value.name ?? 'anonymous'}>`;
  if (isRuClass(value)) return `<class ${value.name}>`;
  if (isRuInstance(value)) return `<instance ${value.klass.name}>`;
  return String(value);
}

export function registerIOStdlib(env: Environment): void {
  const printFn: NativeFunction = {
    name: 'print',
    arity: -1,
    call: (...args: RuValue[]): RuValue => {
      const output = args.map(stringify).join(' ');
      console.log(output);
      return null;
    },
  };

  const printlnFn: NativeFunction = {
    name: 'println',
    arity: -1,
    call: (...args: RuValue[]): RuValue => {
      const output = args.map(stringify).join(' ');
      console.log(output);
      return null;
    },
  };

  env.define('print', printFn);
  env.define('println', printlnFn);
}
