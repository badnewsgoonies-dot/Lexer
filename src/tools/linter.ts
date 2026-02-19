import {
  type Expr,
  type Program,
  type Statement,
} from '../shared/ast.js';
import { Lexer } from '../lang/lexer.js';
import { Parser } from '../lang/parser.js';

export interface LintDiagnostic {
  message: string;
  line: number;
  col: number;
  severity: 'error' | 'warning';
}

interface VariableInfo {
  name: string;
  line: number;
  col: number;
  used: boolean;
}

interface Scope {
  parent?: Scope;
  variables: Map<string, VariableInfo>;
}

class LintAnalyzer {
  private readonly diagnostics: LintDiagnostic[] = [];
  private readonly scopes: Scope[] = [];

  public analyze(program: Program): LintDiagnostic[] {
    const root = this.createScope(undefined);
    this.visitStatements(program.body, root);
    this.collectUnusedVariables(root);
    return this.diagnostics;
  }

  private createScope(parent?: Scope): Scope {
    const scope: Scope = {
      parent,
      variables: new Map<string, VariableInfo>(),
    };
    this.scopes.push(scope);
    return scope;
  }

  private visitStatements(statements: Statement[], scope: Scope): void {
    let sawReturn = false;

    for (const statement of statements) {
      if (sawReturn) {
        this.warn('Unreachable code after return statement.', statement.location?.line, statement.location?.col);
        continue;
      }

      this.visitStatement(statement, scope);
      if (statement.type === 'ReturnStmt') {
        sawReturn = true;
      }
    }
  }

  private visitStatement(statement: Statement, scope: Scope): void {
    switch (statement.type) {
      case 'LetStmt':
        this.visitExpr(statement.initializer, scope);
        this.declareVariable(statement.name.lexeme, statement.name.location.line, statement.name.location.col, scope);
        return;
      case 'ConstStmt':
        this.visitExpr(statement.initializer, scope);
        this.declareVariable(statement.name.lexeme, statement.name.location.line, statement.name.location.col, scope);
        return;
      case 'ExpressionStmt':
        this.visitExpr(statement.expression, scope);
        return;
      case 'BlockStmt': {
        const blockScope = this.createScope(scope);
        this.visitStatements(statement.statements, blockScope);
        this.collectUnusedVariables(blockScope);
        return;
      }
      case 'IfStmt':
        this.visitExpr(statement.condition, scope);
        this.visitStatement(statement.then, scope);
        if (statement.else_) {
          this.visitStatement(statement.else_, scope);
        }
        return;
      case 'WhileStmt':
        this.visitExpr(statement.condition, scope);
        this.visitStatement(statement.body, scope);
        return;
      case 'ForInStmt': {
        this.visitExpr(statement.iterable, scope);
        const loopScope = this.createScope(scope);
        this.declareVariable(
          statement.variable.lexeme,
          statement.variable.location.line,
          statement.variable.location.col,
          loopScope,
        );
        this.visitStatement(statement.body, loopScope);
        this.collectUnusedVariables(loopScope);
        return;
      }
      case 'ReturnStmt':
        if (statement.value) {
          this.visitExpr(statement.value, scope);
        }
        return;
      case 'ImportStmt':
        for (const name of statement.names) {
          this.declareVariable(name.lexeme, name.location.line, name.location.col, scope);
        }
        return;
      case 'FunctionDecl': {
        this.declareVariable(
          statement.name.lexeme,
          statement.name.location.line,
          statement.name.location.col,
          scope,
        );

        const functionScope = this.createScope(scope);
        for (const param of statement.params) {
          this.declareVariable(
            param.name.lexeme,
            param.name.location.line,
            param.name.location.col,
            functionScope,
          );
        }
        this.visitStatement(statement.body, functionScope);
        this.collectUnusedVariables(functionScope);
        return;
      }
      case 'ClassDecl':
        this.declareVariable(
          statement.name.lexeme,
          statement.name.location.line,
          statement.name.location.col,
          scope,
        );
        for (const method of statement.methods) {
          const methodScope = this.createScope(scope);
          this.declareVariable('self', statement.name.location.line, statement.name.location.col, methodScope);
          for (const param of method.params) {
            this.declareVariable(
              param.name.lexeme,
              param.name.location.line,
              param.name.location.col,
              methodScope,
            );
          }
          this.visitStatement(method.body, methodScope);
          this.collectUnusedVariables(methodScope);
        }
        return;
      default:
        return;
    }
  }

  private visitExpr(expression: Expr, scope: Scope): void {
    switch (expression.type) {
      case 'LiteralExpr':
        return;
      case 'GroupingExpr':
        this.visitExpr(expression.expression, scope);
        return;
      case 'UnaryExpr':
        this.visitExpr(expression.operand, scope);
        return;
      case 'BinaryExpr':
      case 'LogicalExpr':
        this.visitExpr(expression.left, scope);
        this.visitExpr(expression.right, scope);
        return;
      case 'VariableExpr':
        this.markUsed(expression.name.lexeme, scope);
        return;
      case 'AssignExpr':
      case 'CompoundAssignExpr':
        this.markUsed(expression.name.lexeme, scope);
        this.visitExpr(expression.value, scope);
        return;
      case 'CallExpr':
        this.visitExpr(expression.callee, scope);
        for (const arg of expression.args) {
          this.visitExpr(arg, scope);
        }
        return;
      case 'MemberExpr':
        this.visitExpr(expression.object, scope);
        return;
      case 'ArrayExpr':
        for (const element of expression.elements) {
          this.visitExpr(element, scope);
        }
        return;
      case 'MapExpr':
        for (let i = 0; i < expression.keys.length; i += 1) {
          this.visitExpr(expression.keys[i], scope);
          this.visitExpr(expression.values[i], scope);
        }
        return;
      case 'TernaryExpr':
        this.visitExpr(expression.condition, scope);
        this.visitExpr(expression.then, scope);
        this.visitExpr(expression.else_, scope);
        return;
      case 'StringInterpExpr':
        for (const part of expression.parts) {
          if (typeof part !== 'string') {
            this.visitExpr(part, scope);
          }
        }
        return;
      case 'IndexExpr':
        this.visitExpr(expression.object, scope);
        this.visitExpr(expression.index, scope);
        return;
      default:
        return;
    }
  }

  private declareVariable(name: string, line: number, col: number, scope: Scope): void {
    if (this.lookupInParents(scope.parent, name)) {
      this.warn(`Shadowed variable '${name}'.`, line, col);
    }

    scope.variables.set(name, {
      name,
      line,
      col,
      used: false,
    });
  }

  private lookupInParents(scope: Scope | undefined, name: string): VariableInfo | undefined {
    let current = scope;
    while (current) {
      const found = current.variables.get(name);
      if (found) {
        return found;
      }
      current = current.parent;
    }
    return undefined;
  }

  private markUsed(name: string, scope: Scope): void {
    let current: Scope | undefined = scope;
    while (current) {
      const variable = current.variables.get(name);
      if (variable) {
        variable.used = true;
        return;
      }
      current = current.parent;
    }
  }

  private collectUnusedVariables(scope: Scope): void {
    for (const variable of scope.variables.values()) {
      if (!variable.used) {
        this.warn(`Unused variable '${variable.name}'.`, variable.line, variable.col);
      }
    }
  }

  private warn(message: string, line = 1, col = 1): void {
    this.diagnostics.push({
      message,
      line,
      col,
      severity: 'warning',
    });
  }
}

export function lint(source: string): LintDiagnostic[] {
  try {
    const lexer = new Lexer(source);
    const tokens = lexer.tokenize();
    const parser = new Parser(tokens);
    const program = parser.parse();

    const diagnostics: LintDiagnostic[] = parser.errors.map((error) => ({
      message: error.message,
      line: error.location?.line ?? 1,
      col: error.location?.col ?? 1,
      severity: 'error',
    }));

    diagnostics.push(...new LintAnalyzer().analyze(program));
    return diagnostics;
  } catch (error) {
    if (error instanceof Error) {
      return [
        {
          message: error.message,
          line: 1,
          col: 1,
          severity: 'error',
        },
      ];
    }

    return [
      {
        message: 'Unknown lint failure.',
        line: 1,
        col: 1,
        severity: 'error',
      },
    ];
  }
}
