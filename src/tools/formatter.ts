import {
  type ArrayExpr,
  type AssignExpr,
  type BinaryExpr,
  type BlockStmt,
  type CallExpr,
  type ClassDecl,
  type CompoundAssignExpr,
  type Expr,
  type ForInStmt,
  type FunctionDecl,
  type GroupingExpr,
  type IfStmt,
  type IndexExpr,
  type LetStmt,
  type LiteralExpr,
  type LogicalExpr,
  type MapExpr,
  type MemberExpr,
  type Program,
  type ReturnStmt,
  type Statement,
  type StringInterpExpr,
  type TernaryExpr,
  type UnaryExpr,
  type VariableExpr,
  type WhileStmt,
} from '../shared/ast.js';
import { parse } from '../lang/parser.js';

const INDENT = '  ';

function isTopLevelDeclaration(statement: Statement): boolean {
  return (
    statement.type === 'ImportStmt' ||
    statement.type === 'LetStmt' ||
    statement.type === 'ConstStmt' ||
    statement.type === 'FunctionDecl' ||
    statement.type === 'ClassDecl'
  );
}

function precedence(expression: Expr): number {
  switch (expression.type) {
    case 'AssignExpr':
    case 'CompoundAssignExpr':
      return 1;
    case 'TernaryExpr':
      return 2;
    case 'LogicalExpr':
      return expression.operator.lexeme === '||' ? 3 : 4;
    case 'BinaryExpr':
      switch (expression.operator.lexeme) {
        case '==':
        case '!=':
          return 5;
        case '<':
        case '<=':
        case '>':
        case '>=':
          return 6;
        case '+':
        case '-':
          return 7;
        case '*':
        case '/':
        case '%':
          return 8;
        default:
          return 7;
      }
    case 'UnaryExpr':
      return 9;
    case 'CallExpr':
    case 'MemberExpr':
    case 'IndexExpr':
      return 10;
    default:
      return 11;
  }
}

function needsParens(child: Expr, parentPrec: number, isRightSide: boolean): boolean {
  const childPrec = precedence(child);
  if (childPrec < parentPrec) {
    return true;
  }
  if (isRightSide && childPrec === parentPrec) {
    return true;
  }
  return false;
}

class Formatter {
  public formatProgram(program: Program): string {
    const chunks: string[] = [];

    for (let i = 0; i < program.body.length; i += 1) {
      const statement = program.body[i];
      const previous = i > 0 ? program.body[i - 1] : null;

      if (
        previous &&
        isTopLevelDeclaration(previous) &&
        isTopLevelDeclaration(statement)
      ) {
        chunks.push('');
      }

      chunks.push(this.formatStatement(statement, 0));
    }

    if (chunks.length === 0) {
      return '';
    }

    return `${chunks.join('\n')}\n`;
  }

  private indent(level: number): string {
    return INDENT.repeat(level);
  }

  private formatStatement(statement: Statement, level: number): string {
    const prefix = this.indent(level);

    switch (statement.type) {
      case 'LetStmt':
        return `${prefix}${this.formatLet(statement, 'let')}`;
      case 'ConstStmt':
        return `${prefix}${this.formatLet(statement, 'const')}`;
      case 'ExpressionStmt':
        return `${prefix}${this.formatExpression(statement.expression)}`;
      case 'BlockStmt':
        return `${prefix}${this.formatBlock(statement, level)}`;
      case 'IfStmt':
        return `${prefix}${this.formatIf(statement, level)}`;
      case 'WhileStmt':
        return `${prefix}while (${this.formatExpression(statement.condition)}) ${this.formatControlBody(
          statement.body,
          level,
        )}`;
      case 'ForInStmt':
        return `${prefix}for ${statement.variable.lexeme} in ${this.formatExpression(statement.iterable)} ${this.formatControlBody(statement.body, level)}`;
      case 'ReturnStmt':
        return `${prefix}${this.formatReturn(statement)}`;
      case 'ImportStmt': {
        const names =
          statement.names.length === 1
            ? statement.names[0].lexeme
            : `{ ${statement.names.map((token) => token.lexeme).join(', ')} }`;
        const source =
          typeof statement.source.literal === 'string'
            ? JSON.stringify(statement.source.literal)
            : statement.source.lexeme;
        return `${prefix}import ${names} from ${source}`;
      }
      case 'FunctionDecl':
        return `${prefix}${this.formatFunction(statement, level, false)}`;
      case 'ClassDecl':
        return `${prefix}${this.formatClass(statement, level)}`;
      default:
        return `${prefix}/* unsupported statement */`;
    }
  }

  private formatLet(statement: LetStmt | { type: 'ConstStmt'; name: LetStmt['name']; typeAnnotation?: LetStmt['typeAnnotation']; initializer: Expr }, keyword: 'let' | 'const'): string {
    const annotation = statement.typeAnnotation ? `: ${statement.typeAnnotation.lexeme}` : '';
    return `${keyword} ${statement.name.lexeme}${annotation} = ${this.formatExpression(statement.initializer)}`;
  }

  private formatReturn(statement: ReturnStmt): string {
    if (!statement.value) {
      return 'return';
    }
    return `return ${this.formatExpression(statement.value)}`;
  }

  private formatFunction(statement: FunctionDecl, level: number, isMethod: boolean): string {
    const params = statement.params
      .map((param) => {
        const annotation = param.typeAnnotation ? `: ${param.typeAnnotation.lexeme}` : '';
        return `${param.name.lexeme}${annotation}`;
      })
      .join(', ');
    const returnType = statement.returnType ? `: ${statement.returnType.lexeme}` : '';
    const keyword = isMethod ? '' : 'fn ';
    return `${keyword}${statement.name.lexeme}(${params})${returnType} ${this.formatBlock(statement.body, level)}`;
  }

  private formatClass(statement: ClassDecl, level: number): string {
    const superclass = statement.superclass ? ` < ${statement.superclass.name.lexeme}` : '';
    if (statement.fields.length === 0 && statement.methods.length === 0) {
      return `class ${statement.name.lexeme}${superclass} {}`;
    }

    const lines: string[] = [];

    for (const field of statement.fields) {
      const annotation = field.type ? `: ${field.type.lexeme}` : '';
      lines.push(`${this.indent(level + 1)}${field.name.lexeme}${annotation}`);
    }

    if (statement.fields.length > 0 && statement.methods.length > 0) {
      lines.push('');
    }

    for (const method of statement.methods) {
      lines.push(`${this.indent(level + 1)}${this.formatFunction(method, level + 1, false)}`);
    }

    return `class ${statement.name.lexeme}${superclass} {\n${lines.join('\n')}\n${this.indent(level)}}`;
  }

  private formatIf(statement: IfStmt, level: number): string {
    const head = `if (${this.formatExpression(statement.condition)}) ${this.formatControlBody(statement.then, level)}`;
    if (!statement.else_) {
      return head;
    }

    return `${head} else ${this.formatControlBody(statement.else_, level)}`;
  }

  private formatControlBody(statement: Statement, level: number): string {
    if (statement.type === 'BlockStmt') {
      return this.formatBlock(statement, level);
    }

    return `{
${this.formatStatement(statement, level + 1)}
${this.indent(level)}}`;
  }

  private formatBlock(block: BlockStmt, level: number): string {
    if (block.statements.length === 0) {
      return '{}';
    }

    const body = block.statements
      .map((statement) => this.formatStatement(statement, level + 1))
      .join('\n');

    return `{\n${body}\n${this.indent(level)}}`;
  }

  private formatExpression(expression: Expr, parentPrec = 0, isRightSide = false): string {
    const currentPrec = precedence(expression);

    let formatted: string;
    switch (expression.type) {
      case 'LiteralExpr':
        formatted = this.formatLiteral(expression);
        break;
      case 'GroupingExpr':
        formatted = `(${this.formatExpression(expression.expression)})`;
        break;
      case 'VariableExpr':
        formatted = expression.name.lexeme;
        break;
      case 'AssignExpr':
        formatted = `${expression.name.lexeme} = ${this.formatExpression(expression.value, currentPrec, true)}`;
        break;
      case 'CompoundAssignExpr':
        formatted = `${expression.name.lexeme} ${expression.operator.lexeme} ${this.formatExpression(expression.value, currentPrec, true)}`;
        break;
      case 'CallExpr':
        formatted = this.formatCall(expression);
        break;
      case 'MemberExpr':
        formatted = this.formatMember(expression);
        break;
      case 'ArrayExpr':
        formatted = this.formatArray(expression);
        break;
      case 'MapExpr':
        formatted = this.formatMap(expression);
        break;
      case 'LogicalExpr':
        formatted = this.formatLogical(expression, currentPrec);
        break;
      case 'TernaryExpr':
        formatted = this.formatTernary(expression, currentPrec);
        break;
      case 'StringInterpExpr':
        formatted = this.formatStringInterpolation(expression);
        break;
      case 'IndexExpr':
        formatted = this.formatIndex(expression);
        break;
      case 'BinaryExpr':
        formatted = this.formatBinary(expression, currentPrec);
        break;
      case 'UnaryExpr':
        formatted = `${expression.operator.lexeme}${this.formatExpression(expression.operand, currentPrec)}`;
        break;
      default:
        formatted = '/* unsupported expression */';
        break;
    }

    if (needsParens(expression, parentPrec, isRightSide)) {
      return `(${formatted})`;
    }

    return formatted;
  }

  private formatLiteral(expression: LiteralExpr): string {
    if (expression.value === null) {
      return 'nil';
    }
    if (typeof expression.value === 'string') {
      return JSON.stringify(expression.value);
    }
    return `${expression.value}`;
  }

  private formatBinary(expression: BinaryExpr, currentPrec: number): string {
    const left = this.formatExpression(expression.left, currentPrec, false);
    const right = this.formatExpression(expression.right, currentPrec, true);
    return `${left} ${expression.operator.lexeme} ${right}`;
  }

  private formatLogical(expression: LogicalExpr, currentPrec: number): string {
    const left = this.formatExpression(expression.left, currentPrec, false);
    const right = this.formatExpression(expression.right, currentPrec, true);
    return `${left} ${expression.operator.lexeme} ${right}`;
  }

  private formatTernary(expression: TernaryExpr, currentPrec: number): string {
    const condition = this.formatExpression(expression.condition, currentPrec, false);
    const then = this.formatExpression(expression.then, currentPrec, false);
    const elseBranch = this.formatExpression(expression.else_, currentPrec, true);
    return `${condition} ? ${then} : ${elseBranch}`;
  }

  private formatCall(expression: CallExpr): string {
    const callee = this.formatExpression(expression.callee, precedence(expression));
    const args = expression.args.map((arg) => this.formatExpression(arg)).join(', ');
    return `${callee}(${args})`;
  }

  private formatMember(expression: MemberExpr): string {
    const object = this.formatExpression(expression.object, precedence(expression));
    if (expression.computed) {
      return `${object}[${expression.property.lexeme}]`;
    }
    return `${object}.${expression.property.lexeme}`;
  }

  private formatIndex(expression: IndexExpr): string {
    const object = this.formatExpression(expression.object, precedence(expression));
    const index = this.formatExpression(expression.index);
    return `${object}[${index}]`;
  }

  private formatArray(expression: ArrayExpr): string {
    const elements = expression.elements.map((element) => this.formatExpression(element)).join(', ');
    return `[${elements}]`;
  }

  private formatMap(expression: MapExpr): string {
    const pairs: string[] = [];

    for (let i = 0; i < expression.keys.length; i += 1) {
      const key = this.formatExpression(expression.keys[i]);
      const value = this.formatExpression(expression.values[i]);
      pairs.push(`${key}: ${value}`);
    }

    return `{${pairs.join(', ')}}`;
  }

  private formatStringInterpolation(expression: StringInterpExpr): string {
    let rendered = '"';

    for (const part of expression.parts) {
      if (typeof part === 'string') {
        rendered += part
          .replace(/\\/g, '\\\\')
          .replace(/"/g, '\\"')
          .replace(/\n/g, '\\n')
          .replace(/\t/g, '\\t');
      } else {
        rendered += `\${${this.formatExpression(part)}}`;
      }
    }

    rendered += '"';
    return rendered;
  }
}

export function format(source: string): string {
  const program = parse(source);
  return new Formatter().formatProgram(program);
}
