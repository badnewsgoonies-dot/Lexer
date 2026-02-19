import { createInterface } from 'node:readline';

import { Interpreter } from '../lang/interpreter.js';
import { parse } from '../lang/parser.js';
import type { RuValue } from '../shared/values.js';

function formatValue(value: RuValue): string {
  if (value === null) {
    return 'nil';
  }

  if (typeof value === 'string') {
    return value;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return `${value}`;
  }

  if (typeof value === 'object' && value !== null && 'elements' in value) {
    const elements = (value.elements as RuValue[]).map((element) => formatValue(element));
    return `[${elements.join(', ')}]`;
  }

  if (typeof value === 'object' && value !== null && 'entries' in value) {
    const pairs: string[] = [];
    for (const [key, entry] of value.entries.entries()) {
      pairs.push(`${key}: ${formatValue(entry)}`);
    }
    return `{${pairs.join(', ')}}`;
  }

  return String(value);
}

function formatError(error: unknown): string {
  if (error && typeof error === 'object' && 'format' in error) {
    const maybeWithFormat = error as { format?: () => string };
    if (typeof maybeWithFormat.format === 'function') {
      return maybeWithFormat.format();
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

function hasUnmatchedBraces(source: string): boolean {
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (const char of source) {
    if (inString) {
      if (escaped) {
        escaped = false;
        continue;
      }
      if (char === '\\') {
        escaped = true;
        continue;
      }
      if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
      continue;
    }

    if (char === '{') {
      depth += 1;
    } else if (char === '}') {
      depth -= 1;
    }
  }

  return depth > 0;
}

export class Repl {
  private readonly interpreter: Interpreter;

  public constructor() {
    this.interpreter = new Interpreter();
  }

  public start(input: NodeJS.ReadableStream, output: NodeJS.WritableStream): void {
    const rl = createInterface({
      input,
      output,
      terminal: true,
    });

    let buffer = '';

    const prompt = (): void => {
      rl.setPrompt(buffer.length > 0 ? '... ' : 'rune> ');
      rl.prompt();
    };

    rl.on('line', (line) => {
      if (line.trim() === '.exit') {
        rl.close();
        return;
      }

      const candidate = buffer.length > 0 ? `${buffer}\n${line}` : line;
      if (hasUnmatchedBraces(candidate)) {
        buffer = candidate;
        prompt();
        return;
      }

      buffer = '';

      if (candidate.trim().length === 0) {
        prompt();
        return;
      }

      try {
        const program = parse(candidate);
        const result = this.interpreter.interpret(program);
        if (result !== null) {
          output.write(`${formatValue(result)}\n`);
        }
      } catch (error) {
        output.write(`${formatError(error)}\n`);
      }

      prompt();
    });

    rl.on('close', () => {
      output.write('bye\n');
    });

    prompt();
  }
}

export function createRepl(): Repl {
  return new Repl();
}
