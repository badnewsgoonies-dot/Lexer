import type {
  ArrayExpr,
  AssignExpr,
  BinaryExpr,
  BlockStmt,
  CallExpr,
  ClassDecl,
  ConstStmt,
  ExpressionStmt,
  ForInStmt,
  FunctionDecl,
  GroupingExpr,
  IfStmt,
  LetStmt,
  LiteralExpr,
  LogicalExpr,
  MapExpr,
  MemberExpr,
  Program,
  ReturnStmt,
  StringInterpExpr,
  TernaryExpr,
  UnaryExpr,
  VariableExpr,
  WhileStmt,
} from './ast.js';

export interface ASTVisitor<T> {
  visitProgram(node: Program): T;
  visitBinaryExpr(node: BinaryExpr): T;
  visitUnaryExpr(node: UnaryExpr): T;
  visitLiteralExpr(node: LiteralExpr): T;
  visitGroupingExpr(node: GroupingExpr): T;
  visitVariableExpr(node: VariableExpr): T;
  visitAssignExpr(node: AssignExpr): T;
  visitCallExpr(node: CallExpr): T;
  visitMemberExpr(node: MemberExpr): T;
  visitArrayExpr(node: ArrayExpr): T;
  visitMapExpr(node: MapExpr): T;
  visitLogicalExpr(node: LogicalExpr): T;
  visitTernaryExpr(node: TernaryExpr): T;
  visitStringInterpExpr(node: StringInterpExpr): T;
  visitLetStmt(node: LetStmt): T;
  visitConstStmt(node: ConstStmt): T;
  visitExpressionStmt(node: ExpressionStmt): T;
  visitBlockStmt(node: BlockStmt): T;
  visitIfStmt(node: IfStmt): T;
  visitWhileStmt(node: WhileStmt): T;
  visitForInStmt(node: ForInStmt): T;
  visitReturnStmt(node: ReturnStmt): T;
  visitFunctionDecl(node: FunctionDecl): T;
  visitClassDecl(node: ClassDecl): T;
}
