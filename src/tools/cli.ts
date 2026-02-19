import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { interpret } from '../lang/interpreter.js';
import { bundle } from './bundler.js';
import { parseConfig, defaultConfig } from './config.js';
import { generateDocs } from './doc-gen.js';
import { format } from './formatter.js';
import { lint } from './linter.js';
import { createRepl } from './repl.js';
import { runTests } from './test-runner.js';

function usage(): string {
  return [
    'Rune CLI',
    'Usage: rune <command> [file]',
    'Commands:',
    '  run <file>     Execute a Rune file',
    '  repl           Start interactive REPL',
    '  fmt <file>     Format Rune source',
    '  lint <file>    Lint Rune source',
    '  test <file>    Run Rune tests',
    '  doc <file>     Generate docs from /// comments',
    '  bundle <file>  Bundle Rune modules',
  ].join('\n');
}

function readSource(filePath: string): string {
  return readFileSync(filePath, 'utf8');
}

function print(value: string): void {
  process.stdout.write(`${value}\n`);
}

function printError(value: string): void {
  process.stderr.write(`${value}\n`);
}

function handleRun(filePath: string): number {
  const source = readSource(filePath);
  const result = interpret(source);
  if (result !== null) {
    print(String(result));
  }
  return 0;
}

function handleFmt(filePath: string): number {
  const source = readSource(filePath);
  process.stdout.write(format(source));
  return 0;
}

function handleLint(filePath: string): number {
  const source = readSource(filePath);
  const diagnostics = lint(source);

  for (const diagnostic of diagnostics) {
    print(`${diagnostic.severity.toUpperCase()} ${diagnostic.line}:${diagnostic.col} ${diagnostic.message}`);
  }

  return diagnostics.some((diagnostic) => diagnostic.severity === 'error') ? 1 : 0;
}

function handleTest(filePath: string): number {
  const source = readSource(filePath);
  const suites = runTests(source);

  let totalPassed = 0;
  let totalFailed = 0;

  for (const suite of suites) {
    print(`Suite: ${suite.name}`);
    for (const test of suite.tests) {
      if (test.passed) {
        print(`  PASS ${test.name}`);
      } else {
        print(`  FAIL ${test.name}${test.error ? ` - ${test.error}` : ''}`);
      }
    }
    totalPassed += suite.passed;
    totalFailed += suite.failed;
  }

  print(`Passed: ${totalPassed}`);
  print(`Failed: ${totalFailed}`);
  return totalFailed > 0 ? 1 : 0;
}

function handleDoc(filePath: string): number {
  const source = readSource(filePath);
  const docs = generateDocs(source);
  print(JSON.stringify(docs, null, 2));
  return 0;
}

function handleBundle(filePath: string): number {
  const entrySource = readSource(filePath);
  const entryDir = dirname(resolve(filePath));

  const result = bundle(entrySource, (name) => {
    try {
      const directPath = resolve(entryDir, name);
      return readSource(directPath);
    } catch {
      try {
        const runePath = resolve(entryDir, `${name}.rune`);
        return readSource(runePath);
      } catch {
        return null;
      }
    }
  });

  if (result.errors.length > 0) {
    for (const error of result.errors) {
      printError(error);
    }
  }

  print(result.output);
  return result.errors.length > 0 ? 1 : 0;
}

export function runCli(argv: string[] = process.argv): number {
  const [, , command, filePath] = argv;

  if (!command) {
    print(usage());
    return 1;
  }

  if (command === 'repl') {
    createRepl().start(process.stdin, process.stdout);
    return 0;
  }

  if (!filePath) {
    printError(`Missing file for command '${command}'.`);
    print(usage());
    return 1;
  }

  try {
    switch (command) {
      case 'run':
        return handleRun(filePath);
      case 'fmt':
        return handleFmt(filePath);
      case 'lint':
        return handleLint(filePath);
      case 'test':
        return handleTest(filePath);
      case 'doc':
        return handleDoc(filePath);
      case 'bundle':
        return handleBundle(filePath);
      case 'config:defaults':
        print(JSON.stringify(defaultConfig(), null, 2));
        return 0;
      case 'config:parse':
        print(JSON.stringify(parseConfig(readSource(filePath)), null, 2));
        return 0;
      default:
        printError(`Unknown command '${command}'.`);
        print(usage());
        return 1;
    }
  } catch (error) {
    if (error instanceof Error) {
      printError(error.message);
    } else {
      printError(String(error));
    }
    return 1;
  }
}

const invokedPath = process.argv[1] ? pathToFileURL(process.argv[1]).href : '';
if (invokedPath === import.meta.url) {
  process.exitCode = runCli(process.argv);
}
