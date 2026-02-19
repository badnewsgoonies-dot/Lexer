import type { SourceLocation } from './source.js';

export class RuError extends Error {
  public readonly location?: SourceLocation;

  public constructor(message: string, location?: SourceLocation) {
    super(message);
    this.location = location;
    this.name = new.target.name;
  }

  public format(): string {
    if (!this.location) {
      return `${this.name}: ${this.message}`;
    }
    return `${this.name}: ${this.message} at line ${this.location.line}, col ${this.location.col}`;
  }
}

export class LexError extends RuError {}
export class ParseError extends RuError {}
export class TypeError extends RuError {}
export class RuntimeError extends RuError {}
