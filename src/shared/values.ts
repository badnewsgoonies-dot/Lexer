import type { ASTNode } from './ast.js';
import type { Token } from './tokens.js';
import { RuType } from './types.js';

export interface RuFunction {
  name: string | null;
  params: Array<{ name: string; type?: RuType }>;
  body: ASTNode;
  closure: any;
  isMethod: boolean;
}

export interface RuClass {
  name: string;
  methods: Map<string, RuFunction>;
  fields: Map<string, RuType | null>;
  superclass: RuClass | null;
}

export interface RuInstance {
  klass: RuClass;
  fields: Map<string, RuValue>;
}

export interface RuArray {
  elements: RuValue[];
}

export interface RuMap {
  entries: Map<string, RuValue>;
}

export interface NativeFunction {
  name: string;
  arity: number;
  call: (...args: RuValue[]) => RuValue;
}

export type RuValue =
  | number
  | string
  | boolean
  | null
  | RuFunction
  | RuClass
  | RuInstance
  | RuArray
  | RuMap
  | NativeFunction;

export type RuSymbolToken = Token;
