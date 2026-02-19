import { RuntimeError } from '../shared/errors.js';
import type { RuValue } from '../shared/values.js';

export class Environment {
  public readonly values: Map<string, RuValue>;
  public readonly constants: Set<string>;
  public readonly parent?: Environment;

  public constructor(parent?: Environment) {
    this.values = new Map<string, RuValue>();
    this.constants = new Set<string>();
    this.parent = parent;
  }

  public define(name: string, value: RuValue, isConst = false): void {
    this.values.set(name, value);
    if (isConst) {
      this.constants.add(name);
    }
  }

  public get(name: string): RuValue {
    if (this.values.has(name)) {
      return this.values.get(name) as RuValue;
    }

    if (this.parent) {
      return this.parent.get(name);
    }

    throw new RuntimeError(`Undefined variable '${name}'.`);
  }

  public set(name: string, value: RuValue): void {
    if (this.values.has(name)) {
      if (this.constants.has(name)) {
        throw new RuntimeError(`Cannot reassign constant '${name}'.`);
      }
      this.values.set(name, value);
      return;
    }

    if (this.parent) {
      this.parent.set(name, value);
      return;
    }

    throw new RuntimeError(`Undefined variable '${name}'.`);
  }

  public has(name: string): boolean {
    if (this.values.has(name)) {
      return true;
    }
    return this.parent ? this.parent.has(name) : false;
  }

  public getAt(depth: number, name: string): RuValue {
    const env = this.ancestor(depth);
    if (!env.values.has(name)) {
      throw new RuntimeError(`Undefined variable '${name}' at depth ${depth}.`);
    }
    return env.values.get(name) as RuValue;
  }

  public ancestor(depth: number): Environment {
    let environment: Environment = this;

    for (let i = 0; i < depth; i += 1) {
      if (!environment.parent) {
        throw new RuntimeError(`Invalid environment depth ${depth}.`);
      }
      environment = environment.parent;
    }

    return environment;
  }
}
