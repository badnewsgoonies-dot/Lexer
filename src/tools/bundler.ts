import type { ImportStmt } from '../shared/ast.js';
import { TokenType } from '../shared/tokens.js';
import { Lexer } from '../lang/lexer.js';
import { Parser } from '../lang/parser.js';

export interface BundleResult {
  output: string;
  modules: string[];
  errors: string[];
}

interface ModuleRecord {
  name: string;
  source: string;
  imports: string[];
}

const ENTRY_MODULE = '<entry>';

function sourceTokenToModuleName(importStmt: ImportStmt): string {
  if (
    importStmt.source.type === TokenType.String ||
    importStmt.source.type === TokenType.StringInterp
  ) {
    if (typeof importStmt.source.literal === 'string') {
      return importStmt.source.literal;
    }

    const lexeme = importStmt.source.lexeme;
    if (lexeme.length >= 2 && lexeme.startsWith('"') && lexeme.endsWith('"')) {
      return lexeme.slice(1, -1);
    }
  }

  return importStmt.source.lexeme;
}

function parseImports(source: string, moduleName: string, errors: string[]): string[] {
  try {
    const lexer = new Lexer(source, moduleName);
    const parser = new Parser(lexer.tokenize());
    const program = parser.parse();

    for (const error of parser.errors) {
      errors.push(`${moduleName}: ${error.format()}`);
    }

    const imports: string[] = [];
    for (const statement of program.body) {
      if (statement.type === 'ImportStmt') {
        imports.push(sourceTokenToModuleName(statement));
      }
    }
    return imports;
  } catch (error) {
    if (error instanceof Error) {
      errors.push(`${moduleName}: ${error.message}`);
    } else {
      errors.push(`${moduleName}: unknown parse error.`);
    }
    return [];
  }
}

function commentImports(source: string): string {
  return source
    .split(/\r?\n/)
    .map((line) => {
      if (/^\s*import\b/.test(line)) {
        return `// ${line.trim()}`;
      }
      return line;
    })
    .join('\n');
}

function indentSource(source: string): string {
  if (!source.trim()) {
    return '  // empty module';
  }

  return source
    .split(/\r?\n/)
    .map((line) => `  ${line}`)
    .join('\n');
}

export function bundle(
  entrySource: string,
  resolveModule?: (name: string) => string | null,
): BundleResult {
  const errors: string[] = [];
  const records = new Map<string, ModuleRecord>();

  records.set(ENTRY_MODULE, {
    name: ENTRY_MODULE,
    source: entrySource,
    imports: parseImports(entrySource, ENTRY_MODULE, errors),
  });

  const visiting = new Set<string>();
  const visited = new Set<string>();
  const stack: string[] = [];
  const orderedModules: string[] = [];

  const ensureRecord = (moduleName: string, importer: string): void => {
    if (records.has(moduleName)) {
      return;
    }

    if (!resolveModule) {
      return;
    }

    const resolved = resolveModule(moduleName);
    if (resolved === null) {
      errors.push(`Unable to resolve module '${moduleName}' imported by '${importer}'.`);
      return;
    }

    records.set(moduleName, {
      name: moduleName,
      source: resolved,
      imports: parseImports(resolved, moduleName, errors),
    });
  };

  const dfs = (moduleName: string): void => {
    if (visited.has(moduleName)) {
      return;
    }

    if (visiting.has(moduleName)) {
      const cycleStart = stack.indexOf(moduleName);
      const cycle = [...stack.slice(cycleStart), moduleName];
      errors.push(`Circular dependency detected: ${cycle.join(' -> ')}`);
      return;
    }

    visiting.add(moduleName);
    stack.push(moduleName);

    const record = records.get(moduleName);
    if (record) {
      for (const importedModule of record.imports) {
        ensureRecord(importedModule, moduleName);
        if (records.has(importedModule)) {
          dfs(importedModule);
        }
      }
    }

    stack.pop();
    visiting.delete(moduleName);
    visited.add(moduleName);
    orderedModules.push(moduleName);
  };

  dfs(ENTRY_MODULE);

  const outputChunks = orderedModules.map((moduleName) => {
    const record = records.get(moduleName);
    if (!record) {
      return `// Module: ${moduleName}\n{\n  // missing module source\n}`;
    }

    const body = commentImports(record.source);
    return `// Module: ${record.name}\n{\n${indentSource(body)}\n}`;
  });

  return {
    output: outputChunks.join('\n\n'),
    modules: orderedModules,
    errors,
  };
}
