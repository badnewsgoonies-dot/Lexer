import {
  type ArrayExpr,
  type AssignExpr,
  type BinaryExpr,
  type BlockStmt,
  type CallExpr,
  type ClassDecl,
  type CompoundAssignExpr,
  type ConstStmt,
  type Expr,
  type ExpressionStmt,
  type ForInStmt,
  type FunctionDecl,
  type GroupingExpr,
  type IfStmt,
  type ImportStmt,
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
import { ParseError } from '../shared/errors.js';
import { TokenType, type Token } from '../shared/tokens.js';
import { tokenize } from './lexer.js';

export class Parser {
  private readonly tokens: Token[];
  private current = 0;
  public readonly errors: ParseError[] = [];

  public constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  public parse(): Program {
    const body: Statement[] = [];
    this.skipNewlines();

    while (!this.isAtEnd()) {
      const declaration = this.declaration();
      if (declaration) {
        body.push(declaration);
      }
      this.skipNewlines();
    }

    return { type: 'Program', body };
  }

  private declaration(): Statement | undefined {
    try {
      if (this.match(TokenType.Import)) {
        return this.importStatement();
      }
      if (this.match(TokenType.Let)) {
        return this.letDeclaration();
      }
      if (this.match(TokenType.Const)) {
        return this.constDeclaration();
      }
      if (this.match(TokenType.Fn)) {
        return this.fnDeclaration();
      }
      if (this.match(TokenType.Class)) {
        return this.classDeclaration();
      }
      return this.statement();
    } catch (error) {
      if (error instanceof ParseError) {
        this.errors.push(error);
        this.synchronize();
        return undefined;
      }
      throw error;
    }
  }

  private statement(): Statement {
    if (this.match(TokenType.If)) {
      return this.ifStatement();
    }
    if (this.match(TokenType.While)) {
      return this.whileStatement();
    }
    if (this.match(TokenType.For)) {
      return this.forInStatement();
    }
    if (this.match(TokenType.Return)) {
      return this.returnStatement();
    }
    if (this.check(TokenType.LeftBrace) && !this.isMapLiteralStart()) {
      this.advance();
      const openBrace = this.previous();
      const block = this.block();
      block.location = openBrace.location;
      return block;
    }
    return this.expressionStatement();
  }

  private expressionStatement(): ExpressionStmt {
    const expression = this.expression();
    this.consumeTerminator(false);
    return {
      type: 'ExpressionStmt',
      expression,
      location: expression.location,
    };
  }

  private letDeclaration(): LetStmt {
    const keyword = this.previous();
    const name = this.consume(TokenType.Identifier, "Expected variable name after 'let'.");
    let typeAnnotation: Token | undefined;
    if (this.match(TokenType.Colon)) {
      typeAnnotation = this.consume(
        TokenType.Identifier,
        'Expected type annotation after colon.',
      );
    }
    this.consume(TokenType.Equal, "Expected '=' in let declaration.");
    const initializer = this.expression();
    this.consumeTerminator(false);
    return {
      type: 'LetStmt',
      name,
      typeAnnotation,
      initializer,
      location: keyword.location,
    };
  }

  private constDeclaration(): ConstStmt {
    const keyword = this.previous();
    const name = this.consume(TokenType.Identifier, "Expected constant name after 'const'.");
    let typeAnnotation: Token | undefined;
    if (this.match(TokenType.Colon)) {
      typeAnnotation = this.consume(
        TokenType.Identifier,
        'Expected type annotation after colon.',
      );
    }
    this.consume(TokenType.Equal, "Expected '=' in const declaration.");
    const initializer = this.expression();
    this.consumeTerminator(false);
    return {
      type: 'ConstStmt',
      name,
      typeAnnotation,
      initializer,
      location: keyword.location,
    };
  }

  private fnDeclaration(): FunctionDecl {
    const name = this.consume(TokenType.Identifier, "Expected function name after 'fn'.");
    return this.finishFunctionDeclaration(name);
  }

  private classDeclaration(): ClassDecl {
    const classToken = this.previous();
    const name = this.consume(TokenType.Identifier, "Expected class name after 'class'.");

    let superclass: VariableExpr | undefined;
    if (this.match(TokenType.Less)) {
      const superclassName = this.consume(
        TokenType.Identifier,
        'Expected superclass name after <.',
      );
      superclass = {
        type: 'VariableExpr',
        name: superclassName,
        location: superclassName.location,
      };
    }

    this.consume(TokenType.LeftBrace, "Expected '{' before class body.");

    const methods: FunctionDecl[] = [];
    const fields: Array<{ name: Token; type?: Token }> = [];
    this.skipNewlines();

    while (!this.check(TokenType.RightBrace) && !this.isAtEnd()) {
      if (this.match(TokenType.Fn)) {
        const methodName = this.consume(TokenType.Identifier, 'Expected method name.');
        methods.push(this.finishFunctionDeclaration(methodName));
        this.consumeTerminator(false);
        this.skipNewlines();
        continue;
      }

      if (this.check(TokenType.Identifier) && this.checkNext(TokenType.LeftParen)) {
        const methodName = this.advance();
        methods.push(this.finishFunctionDeclaration(methodName));
        this.consumeTerminator(false);
        this.skipNewlines();
        continue;
      }

      const fieldName = this.consume(TokenType.Identifier, 'Expected class field name.');
      let fieldType: Token | undefined;
      if (this.match(TokenType.Colon)) {
        fieldType = this.consume(TokenType.Identifier, 'Expected field type annotation.');
      }
      if (this.match(TokenType.Equal)) {
        this.expression();
      }
      fields.push({ name: fieldName, type: fieldType });
      this.consumeTerminator(false);
      this.skipNewlines();
    }

    this.consume(TokenType.RightBrace, "Expected '}' after class body.");
    return {
      type: 'ClassDecl',
      name,
      superclass,
      methods,
      fields,
      location: classToken.location,
    };
  }

  private ifStatement(): IfStmt {
    const keyword = this.previous();
    let condition: Expr;

    if (this.match(TokenType.LeftParen)) {
      condition = this.expression();
      this.consume(TokenType.RightParen, "Expected ')' after if condition.");
    } else {
      condition = this.expression();
    }

    const then = this.statement();
    const else_ = this.match(TokenType.Else) ? this.statement() : undefined;

    return {
      type: 'IfStmt',
      condition,
      then,
      else_,
      location: keyword.location,
    };
  }

  private whileStatement(): WhileStmt {
    const keyword = this.previous();
    let condition: Expr;

    if (this.match(TokenType.LeftParen)) {
      condition = this.expression();
      this.consume(TokenType.RightParen, "Expected ')' after while condition.");
    } else {
      condition = this.expression();
    }

    const body = this.statement();
    return {
      type: 'WhileStmt',
      condition,
      body,
      location: keyword.location,
    };
  }

  private forInStatement(): ForInStmt {
    const keyword = this.previous();
    const hasParens = this.match(TokenType.LeftParen);

    if (this.match(TokenType.Let) || this.match(TokenType.Const)) {
      // Variable kind is optional in this syntax; we keep only the identifier in AST.
    }

    const variable = this.consume(TokenType.Identifier, "Expected loop variable after 'for'.");
    this.consume(TokenType.In, "Expected 'in' in for-in loop.");
    const iterable = this.expression();

    if (hasParens) {
      this.consume(TokenType.RightParen, "Expected ')' after for-in clause.");
    }

    const body = this.statement();
    return {
      type: 'ForInStmt',
      variable,
      iterable,
      body,
      location: keyword.location,
    };
  }

  private returnStatement(): ReturnStmt {
    const keyword = this.previous();
    let value: Expr | undefined;

    if (!this.check(TokenType.Semicolon) && !this.check(TokenType.Newline) && !this.check(TokenType.RightBrace)) {
      value = this.expression();
    }

    this.consumeTerminator(false);
    return {
      type: 'ReturnStmt',
      value,
      location: keyword.location,
    };
  }

  private block(): BlockStmt {
    const statements: Statement[] = [];
    this.skipNewlines();

    while (!this.check(TokenType.RightBrace) && !this.isAtEnd()) {
      const declaration = this.declaration();
      if (declaration) {
        statements.push(declaration);
      }
      this.skipNewlines();
    }

    this.consume(TokenType.RightBrace, "Expected '}' after block.");
    return {
      type: 'BlockStmt',
      statements,
    };
  }

  private importStatement(): ImportStmt {
    const importToken = this.previous();
    const names: Token[] = [];

    if (this.match(TokenType.LeftBrace)) {
      if (!this.check(TokenType.RightBrace)) {
        do {
          names.push(this.consume(TokenType.Identifier, 'Expected imported name.'));
        } while (this.match(TokenType.Comma));
      }
      this.consume(TokenType.RightBrace, "Expected '}' after import names.");
    } else {
      names.push(this.consume(TokenType.Identifier, 'Expected imported name.'));
      while (this.match(TokenType.Comma)) {
        names.push(this.consume(TokenType.Identifier, 'Expected imported name.'));
      }
    }

    this.consume(TokenType.From, "Expected 'from' in import statement.");
    const source = this.consumeAny(
      [TokenType.String, TokenType.StringInterp, TokenType.Identifier],
      'Expected import source.',
    );
    this.consumeTerminator(false);

    return {
      type: 'ImportStmt',
      names,
      source,
      location: importToken.location,
    };
  }

  private expression(): Expr {
    return this.assignment();
  }

  private assignment(): Expr {
    const expr = this.ternary();

    if (
      this.match(
        TokenType.Equal,
        TokenType.PlusEqual,
        TokenType.MinusEqual,
        TokenType.StarEqual,
        TokenType.SlashEqual,
      )
    ) {
      const operator = this.previous();
      const value = this.assignment();

      if (expr.type === 'VariableExpr') {
        if (operator.type === TokenType.Equal) {
          const assignExpr: AssignExpr = {
            type: 'AssignExpr',
            name: expr.name,
            value,
            location: expr.location,
          };
          return assignExpr;
        }

        const compoundExpr: CompoundAssignExpr = {
          type: 'CompoundAssignExpr',
          name: expr.name,
          operator,
          value,
          location: expr.location,
        };
        return compoundExpr;
      }

      this.error(operator, 'Invalid assignment target.');
    }

    return expr;
  }

  private ternary(): Expr {
    let expr = this.or_();

    if (this.match(TokenType.Question)) {
      const then = this.expression();
      this.consume(TokenType.Colon, "Expected ':' in ternary expression.");
      const else_ = this.ternary();
      const ternaryExpr: TernaryExpr = {
        type: 'TernaryExpr',
        condition: expr,
        then,
        else_,
        location: expr.location,
      };
      expr = ternaryExpr;
    }

    return expr;
  }

  private or_(): Expr {
    let expr = this.and_();

    while (this.match(TokenType.Or)) {
      const operator = this.previous();
      const right = this.and_();
      const logicalExpr: LogicalExpr = {
        type: 'LogicalExpr',
        left: expr,
        operator,
        right,
        location: expr.location,
      };
      expr = logicalExpr;
    }

    return expr;
  }

  private and_(): Expr {
    let expr = this.equality();

    while (this.match(TokenType.And)) {
      const operator = this.previous();
      const right = this.equality();
      const logicalExpr: LogicalExpr = {
        type: 'LogicalExpr',
        left: expr,
        operator,
        right,
        location: expr.location,
      };
      expr = logicalExpr;
    }

    return expr;
  }

  private equality(): Expr {
    let expr = this.comparison();

    while (this.match(TokenType.EqualEqual, TokenType.BangEqual)) {
      const operator = this.previous();
      const right = this.comparison();
      const binaryExpr: BinaryExpr = {
        type: 'BinaryExpr',
        left: expr,
        operator,
        right,
        location: expr.location,
      };
      expr = binaryExpr;
    }

    return expr;
  }

  private comparison(): Expr {
    let expr = this.addition();

    while (
      this.match(
        TokenType.Less,
        TokenType.LessEqual,
        TokenType.Greater,
        TokenType.GreaterEqual,
      )
    ) {
      const operator = this.previous();
      const right = this.addition();
      const binaryExpr: BinaryExpr = {
        type: 'BinaryExpr',
        left: expr,
        operator,
        right,
        location: expr.location,
      };
      expr = binaryExpr;
    }

    return expr;
  }

  private addition(): Expr {
    let expr = this.multiplication();

    while (this.match(TokenType.Plus, TokenType.Minus)) {
      const operator = this.previous();
      const right = this.multiplication();
      const binaryExpr: BinaryExpr = {
        type: 'BinaryExpr',
        left: expr,
        operator,
        right,
        location: expr.location,
      };
      expr = binaryExpr;
    }

    return expr;
  }

  private multiplication(): Expr {
    let expr = this.unary();

    while (this.match(TokenType.Star, TokenType.Slash, TokenType.Percent)) {
      const operator = this.previous();
      const right = this.unary();
      const binaryExpr: BinaryExpr = {
        type: 'BinaryExpr',
        left: expr,
        operator,
        right,
        location: expr.location,
      };
      expr = binaryExpr;
    }

    return expr;
  }

  private unary(): Expr {
    if (this.match(TokenType.Bang, TokenType.Minus)) {
      const operator = this.previous();
      const operand = this.unary();
      const unaryExpr: UnaryExpr = {
        type: 'UnaryExpr',
        operator,
        operand,
        location: operator.location,
      };
      return unaryExpr;
    }

    return this.call();
  }

  private call(): Expr {
    let expr = this.primary();

    while (true) {
      if (this.match(TokenType.LeftParen)) {
        const args: Expr[] = [];
        if (!this.check(TokenType.RightParen)) {
          do {
            args.push(this.expression());
          } while (this.match(TokenType.Comma));
        }
        this.consume(TokenType.RightParen, "Expected ')' after function arguments.");
        const callExpr: CallExpr = {
          type: 'CallExpr',
          callee: expr,
          args,
          location: expr.location,
        };
        expr = callExpr;
        continue;
      }

      if (this.match(TokenType.Dot)) {
        const property = this.consume(TokenType.Identifier, 'Expected property name after dot.');
        const memberExpr: MemberExpr = {
          type: 'MemberExpr',
          object: expr,
          property,
          computed: false,
          location: expr.location,
        };
        expr = memberExpr;
        continue;
      }

      if (this.match(TokenType.LeftBracket)) {
        const index = this.expression();
        this.consume(TokenType.RightBracket, "Expected ']' after index expression.");
        const indexExpr: IndexExpr = {
          type: 'IndexExpr',
          object: expr,
          index,
          location: expr.location,
        };
        expr = indexExpr;
        continue;
      }

      break;
    }

    return expr;
  }

  private primary(): Expr {
    if (this.match(TokenType.Number)) {
      const token = this.previous();
      const literalExpr: LiteralExpr = {
        type: 'LiteralExpr',
        value: token.literal as number,
        location: token.location,
      };
      return literalExpr;
    }

    if (this.match(TokenType.String)) {
      const token = this.previous();
      const literalExpr: LiteralExpr = {
        type: 'LiteralExpr',
        value: token.literal as string,
        location: token.location,
      };
      return literalExpr;
    }

    if (this.match(TokenType.StringInterp)) {
      const token = this.previous();
      const interpExpr: StringInterpExpr = {
        type: 'StringInterpExpr',
        parts: [String(token.literal ?? '')],
        location: token.location,
      };
      return interpExpr;
    }

    if (this.match(TokenType.True)) {
      return {
        type: 'LiteralExpr',
        value: true,
        location: this.previous().location,
      };
    }

    if (this.match(TokenType.False)) {
      return {
        type: 'LiteralExpr',
        value: false,
        location: this.previous().location,
      };
    }

    if (this.match(TokenType.Nil)) {
      return {
        type: 'LiteralExpr',
        value: null,
        location: this.previous().location,
      };
    }

    if (this.match(TokenType.Identifier, TokenType.Self)) {
      const name = this.previous();
      const variableExpr: VariableExpr = {
        type: 'VariableExpr',
        name,
        location: name.location,
      };
      return variableExpr;
    }

    if (this.match(TokenType.LeftParen)) {
      const open = this.previous();
      const expression = this.expression();
      this.consume(TokenType.RightParen, "Expected ')' after grouped expression.");
      const groupingExpr: GroupingExpr = {
        type: 'GroupingExpr',
        expression,
        location: open.location,
      };
      return groupingExpr;
    }

    if (this.match(TokenType.LeftBracket)) {
      const open = this.previous();
      const elements: Expr[] = [];
      if (!this.check(TokenType.RightBracket)) {
        do {
          elements.push(this.expression());
        } while (this.match(TokenType.Comma));
      }
      this.consume(TokenType.RightBracket, "Expected ']' after array literal.");
      const arrayExpr: ArrayExpr = {
        type: 'ArrayExpr',
        elements,
        location: open.location,
      };
      return arrayExpr;
    }

    if (this.match(TokenType.LeftBrace)) {
      const open = this.previous();
      const keys: Expr[] = [];
      const values: Expr[] = [];

      if (!this.check(TokenType.RightBrace)) {
        do {
          keys.push(this.expression());
          this.consume(TokenType.Colon, "Expected ':' between map key and value.");
          values.push(this.expression());
        } while (this.match(TokenType.Comma));
      }

      this.consume(TokenType.RightBrace, "Expected '}' after map literal.");
      const mapExpr: MapExpr = {
        type: 'MapExpr',
        keys,
        values,
        location: open.location,
      };
      return mapExpr;
    }

    throw this.error(this.peek(), `Expected expression, found '${this.peek().lexeme}'.`);
  }

  private finishFunctionDeclaration(name: Token): FunctionDecl {
    this.consume(TokenType.LeftParen, "Expected '(' after function name.");
    const params: Array<{ name: Token; typeAnnotation?: Token }> = [];

    if (!this.check(TokenType.RightParen)) {
      do {
        const paramName = this.consume(TokenType.Identifier, 'Expected parameter name.');
        let typeAnnotation: Token | undefined;
        if (this.match(TokenType.Colon)) {
          typeAnnotation = this.consume(TokenType.Identifier, 'Expected parameter type annotation.');
        }
        params.push({ name: paramName, typeAnnotation });
      } while (this.match(TokenType.Comma));
    }

    this.consume(TokenType.RightParen, "Expected ')' after function parameters.");

    let returnType: Token | undefined;
    if (this.match(TokenType.Colon)) {
      returnType = this.consume(TokenType.Identifier, 'Expected return type annotation.');
    }

    this.consume(TokenType.LeftBrace, "Expected '{' before function body.");
    const body = this.block();

    return {
      type: 'FunctionDecl',
      name,
      params,
      returnType,
      body,
      location: name.location,
    };
  }

  private synchronize(): void {
    this.advance();

    while (!this.isAtEnd()) {
      if (
        this.previous().type === TokenType.Semicolon ||
        this.previous().type === TokenType.Newline
      ) {
        return;
      }

      switch (this.peek().type) {
        case TokenType.Let:
        case TokenType.Const:
        case TokenType.Fn:
        case TokenType.Class:
        case TokenType.If:
        case TokenType.While:
        case TokenType.For:
        case TokenType.Return:
        case TokenType.Import:
          return;
        default:
          break;
      }

      this.advance();
    }
  }

  private skipNewlines(): void {
    while (this.match(TokenType.Newline)) {
      // no-op
    }
  }

  private consumeTerminator(required: boolean): void {
    let consumed = false;
    while (this.match(TokenType.Semicolon, TokenType.Newline)) {
      consumed = true;
    }

    if (required && !consumed && !this.check(TokenType.RightBrace) && !this.check(TokenType.EOF)) {
      throw this.error(this.peek(), 'Expected statement terminator.');
    }
  }

  private match(...types: TokenType[]): boolean {
    for (const type of types) {
      if (this.check(type)) {
        this.advance();
        return true;
      }
    }
    return false;
  }

  private consume(type: TokenType, message: string): Token {
    if (this.check(type)) {
      return this.advance();
    }
    throw this.error(this.peek(), message);
  }

  private consumeAny(types: TokenType[], message: string): Token {
    for (const type of types) {
      if (this.check(type)) {
        return this.advance();
      }
    }
    throw this.error(this.peek(), message);
  }

  private check(type: TokenType): boolean {
    if (this.isAtEnd()) {
      return type === TokenType.EOF;
    }
    return this.peek().type === type;
  }

  private checkNext(type: TokenType): boolean {
    if (this.current + 1 >= this.tokens.length) {
      return false;
    }
    return this.tokens[this.current + 1].type === type;
  }

  private advance(): Token {
    if (!this.isAtEnd()) {
      this.current += 1;
    }
    return this.previous();
  }

  private isAtEnd(): boolean {
    return this.peek().type === TokenType.EOF;
  }

  private peek(): Token {
    return this.tokens[this.current];
  }

  private previous(): Token {
    return this.tokens[this.current - 1];
  }

  private error(token: Token, message: string): ParseError {
    return new ParseError(message, token.location);
  }

  private isMapLiteralStart(): boolean {
    if (!this.check(TokenType.LeftBrace)) {
      return false;
    }

    const keyToken = this.tokens[this.current + 1];
    const maybeColon = this.tokens[this.current + 2];

    if (!keyToken || !maybeColon) {
      return false;
    }

    return (
      (keyToken.type === TokenType.String ||
        keyToken.type === TokenType.Number ||
        keyToken.type === TokenType.Identifier ||
        keyToken.type === TokenType.True ||
        keyToken.type === TokenType.False ||
        keyToken.type === TokenType.Nil) &&
      maybeColon.type === TokenType.Colon
    );
  }
}

export function parse(input: Token[]): Program;
export function parse(input: string): Program;
export function parse(input: Token[] | string): Program {
  const tokens = Array.isArray(input) ? input : tokenize(input);
  const parser = new Parser(tokens);
  return parser.parse();
}
