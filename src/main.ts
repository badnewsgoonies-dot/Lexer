// Rune Language — Public API

// Core language
export { Lexer, tokenize } from './lang/lexer.js';
export { Parser, parse } from './lang/parser.js';
export { Interpreter, interpret } from './lang/interpreter.js';
export { Environment } from './lang/environment.js';

// Shared types
export { TokenType } from './shared/tokens.js';
export type { Token } from './shared/tokens.js';
export type {
  Program,
  Expr,
  Statement,
  ASTNode,
  BinaryExpr,
  UnaryExpr,
  LiteralExpr,
  GroupingExpr,
  VariableExpr,
  AssignExpr,
  CallExpr,
  MemberExpr,
  ArrayExpr,
  MapExpr,
  LogicalExpr,
  TernaryExpr,
  StringInterpExpr,
  IndexExpr,
  CompoundAssignExpr,
  LetStmt,
  ConstStmt,
  ExpressionStmt,
  BlockStmt,
  IfStmt,
  WhileStmt,
  ForInStmt,
  ReturnStmt,
  ImportStmt,
  FunctionDecl,
  ClassDecl,
} from './shared/ast.js';
export type {
  RuValue,
  RuFunction,
  RuClass,
  RuInstance,
  RuArray,
  RuMap,
  NativeFunction,
} from './shared/values.js';
export { RuType } from './shared/types.js';
export { RuError, LexError, ParseError, TypeError, RuntimeError } from './shared/errors.js';
export type { SourceLocation, Span } from './shared/source.js';
export { SourceFile } from './shared/source.js';

// Tools
export { format } from './tools/formatter.js';
export { lint } from './tools/linter.js';
export type { LintDiagnostic } from './tools/linter.js';
export { runTests } from './tools/test-runner.js';
export type { TestResult, TestSuiteResult } from './tools/test-runner.js';
export { bundle } from './tools/bundler.js';
export type { BundleResult } from './tools/bundler.js';
export { generateDocs } from './tools/doc-gen.js';
export type { DocEntry } from './tools/doc-gen.js';
export { parseConfig, defaultConfig } from './tools/config.js';
export type { RuneConfig } from './tools/config.js';
export { Repl, createRepl } from './tools/repl.js';
