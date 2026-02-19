import type { SourceLocation } from './source.js';
import type { Token } from './tokens.js';

interface BaseNode {
  location?: SourceLocation;
}

export interface Program extends BaseNode {
  type: 'Program';
  body: Statement[];
}

export interface BinaryExpr extends BaseNode {
  type: 'BinaryExpr';
  left: Expr;
  operator: Token;
  right: Expr;
}

export interface UnaryExpr extends BaseNode {
  type: 'UnaryExpr';
  operator: Token;
  operand: Expr;
}

export interface LiteralExpr extends BaseNode {
  type: 'LiteralExpr';
  value: number | string | boolean | null;
}

export interface GroupingExpr extends BaseNode {
  type: 'GroupingExpr';
  expression: Expr;
}

export interface VariableExpr extends BaseNode {
  type: 'VariableExpr';
  name: Token;
}

export interface AssignExpr extends BaseNode {
  type: 'AssignExpr';
  name: Token;
  value: Expr;
}

export interface CallExpr extends BaseNode {
  type: 'CallExpr';
  callee: Expr;
  args: Expr[];
}

export interface MemberExpr extends BaseNode {
  type: 'MemberExpr';
  object: Expr;
  property: Token;
  computed: boolean;
}

export interface ArrayExpr extends BaseNode {
  type: 'ArrayExpr';
  elements: Expr[];
}

export interface MapExpr extends BaseNode {
  type: 'MapExpr';
  keys: Expr[];
  values: Expr[];
}

export interface LogicalExpr extends BaseNode {
  type: 'LogicalExpr';
  left: Expr;
  operator: Token;
  right: Expr;
}

export interface TernaryExpr extends BaseNode {
  type: 'TernaryExpr';
  condition: Expr;
  then: Expr;
  else_: Expr;
}

export interface StringInterpExpr extends BaseNode {
  type: 'StringInterpExpr';
  parts: Array<string | Expr>;
}

export interface IndexExpr extends BaseNode {
  type: 'IndexExpr';
  object: Expr;
  index: Expr;
}

export interface CompoundAssignExpr extends BaseNode {
  type: 'CompoundAssignExpr';
  name: Token;
  operator: Token;
  value: Expr;
}

export interface LetStmt extends BaseNode {
  type: 'LetStmt';
  name: Token;
  typeAnnotation?: Token;
  initializer: Expr;
}

export interface ConstStmt extends BaseNode {
  type: 'ConstStmt';
  name: Token;
  typeAnnotation?: Token;
  initializer: Expr;
}

export interface ExpressionStmt extends BaseNode {
  type: 'ExpressionStmt';
  expression: Expr;
}

export interface BlockStmt extends BaseNode {
  type: 'BlockStmt';
  statements: Statement[];
}

export interface IfStmt extends BaseNode {
  type: 'IfStmt';
  condition: Expr;
  then: Statement;
  else_?: Statement;
}

export interface WhileStmt extends BaseNode {
  type: 'WhileStmt';
  condition: Expr;
  body: Statement;
}

export interface ForInStmt extends BaseNode {
  type: 'ForInStmt';
  variable: Token;
  iterable: Expr;
  body: Statement;
}

export interface ReturnStmt extends BaseNode {
  type: 'ReturnStmt';
  value?: Expr;
}

export interface ImportStmt extends BaseNode {
  type: 'ImportStmt';
  names: Token[];
  source: Token;
}

export interface FunctionDecl extends BaseNode {
  type: 'FunctionDecl';
  name: Token;
  params: Array<{ name: Token; typeAnnotation?: Token }>;
  returnType?: Token;
  body: BlockStmt;
}

export interface ClassDecl extends BaseNode {
  type: 'ClassDecl';
  name: Token;
  superclass?: VariableExpr;
  methods: FunctionDecl[];
  fields: Array<{ name: Token; type?: Token }>;
}

export type Expr =
  | BinaryExpr
  | UnaryExpr
  | LiteralExpr
  | GroupingExpr
  | VariableExpr
  | AssignExpr
  | CallExpr
  | MemberExpr
  | ArrayExpr
  | MapExpr
  | LogicalExpr
  | TernaryExpr
  | StringInterpExpr
  | IndexExpr
  | CompoundAssignExpr;

export type Statement =
  | LetStmt
  | ConstStmt
  | ExpressionStmt
  | BlockStmt
  | IfStmt
  | WhileStmt
  | ForInStmt
  | ReturnStmt
  | ImportStmt
  | FunctionDecl
  | ClassDecl;

export type ASTNode = Expr | Statement | Program;
