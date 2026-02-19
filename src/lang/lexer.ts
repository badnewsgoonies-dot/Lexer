import { LexError } from '../shared/errors.js';
import type { SourceLocation } from '../shared/source.js';
import { TokenType, type Token } from '../shared/tokens.js';

const KEYWORDS: Record<string, TokenType> = {
  let: TokenType.Let,
  const: TokenType.Const,
  fn: TokenType.Fn,
  return: TokenType.Return,
  if: TokenType.If,
  else: TokenType.Else,
  while: TokenType.While,
  for: TokenType.For,
  in: TokenType.In,
  class: TokenType.Class,
  self: TokenType.Self,
  import: TokenType.Import,
  from: TokenType.From,
  export: TokenType.Export,
  describe: TokenType.Describe,
  it: TokenType.It,
  expect: TokenType.Expect,
  range: TokenType.Range,
  true: TokenType.True,
  false: TokenType.False,
  nil: TokenType.Nil,
};

export class Lexer {
  private readonly source: string;
  private readonly filename: string;
  private readonly tokens: Token[] = [];
  private start = 0;
  private current = 0;
  private line = 1;
  private col = 1;
  private tokenLine = 1;
  private tokenCol = 1;

  public constructor(source: string, filename = '<anonymous>') {
    this.source = source;
    this.filename = filename;
  }

  public tokenize(): Token[] {
    while (!this.isAtEnd()) {
      this.start = this.current;
      this.tokenLine = this.line;
      this.tokenCol = this.col;
      this.scanToken();
    }

    this.start = this.current;
    this.tokenLine = this.line;
    this.tokenCol = this.col;
    this.addToken(TokenType.EOF, null);
    return this.tokens;
  }

  private scanToken(): void {
    const char = this.advance();

    switch (char) {
      case '(':
        this.addToken(TokenType.LeftParen);
        break;
      case ')':
        this.addToken(TokenType.RightParen);
        break;
      case '{':
        this.addToken(TokenType.LeftBrace);
        break;
      case '}':
        this.addToken(TokenType.RightBrace);
        break;
      case '[':
        this.addToken(TokenType.LeftBracket);
        break;
      case ']':
        this.addToken(TokenType.RightBracket);
        break;
      case ',':
        this.addToken(TokenType.Comma);
        break;
      case '.':
        this.addToken(this.match('.') ? TokenType.DotDot : TokenType.Dot);
        break;
      case ':':
        this.addToken(TokenType.Colon);
        break;
      case ';':
        this.addToken(TokenType.Semicolon);
        break;
      case '?':
        this.addToken(TokenType.Question);
        break;
      case '+':
        this.addToken(this.match('=') ? TokenType.PlusEqual : TokenType.Plus);
        break;
      case '-':
        if (this.match('>')) {
          this.addToken(TokenType.Arrow);
        } else {
          this.addToken(this.match('=') ? TokenType.MinusEqual : TokenType.Minus);
        }
        break;
      case '*':
        this.addToken(this.match('=') ? TokenType.StarEqual : TokenType.Star);
        break;
      case '%':
        this.addToken(TokenType.Percent);
        break;
      case '!':
        this.addToken(this.match('=') ? TokenType.BangEqual : TokenType.Bang);
        break;
      case '=':
        this.addToken(this.match('=') ? TokenType.EqualEqual : TokenType.Equal);
        break;
      case '<':
        this.addToken(this.match('=') ? TokenType.LessEqual : TokenType.Less);
        break;
      case '>':
        this.addToken(this.match('=') ? TokenType.GreaterEqual : TokenType.Greater);
        break;
      case '&':
        if (this.match('&')) {
          this.addToken(TokenType.And);
          break;
        }
        this.error(`Unexpected character '${char}'.`);
        break;
      case '|':
        if (this.match('|')) {
          this.addToken(TokenType.Or);
          break;
        }
        this.error(`Unexpected character '${char}'.`);
        break;
      case '#':
        if (this.match('[')) {
          this.addToken(TokenType.HashBracket);
          break;
        }
        this.error(`Unexpected character '${char}'.`);
        break;
      case '/':
        if (this.match('/')) {
          while (!this.isAtEnd() && this.peek() !== '\n') {
            this.advance();
          }
          break;
        }
        if (this.match('*')) {
          this.consumeBlockComment();
          break;
        }
        this.addToken(this.match('=') ? TokenType.SlashEqual : TokenType.Slash);
        break;
      case ' ':
      case '\r':
      case '\t':
        this.skipWhitespace();
        break;
      case '\n':
        this.addToken(TokenType.Newline);
        break;
      case '"':
        this.string();
        break;
      default:
        if (this.isDigit(char)) {
          this.number();
          break;
        }
        if (this.isIdentifierStart(char)) {
          this.identifier();
          break;
        }
        this.error(`Unexpected character '${char}'.`);
    }
  }

  private consumeBlockComment(): void {
    while (!this.isAtEnd()) {
      if (this.peek() === '*' && this.peekNext() === '/') {
        this.advance();
        this.advance();
        return;
      }
      this.advance();
    }
    this.error('Unterminated block comment.');
  }

  private identifier(): void {
    while (this.isIdentifierPart(this.peek())) {
      this.advance();
    }

    const text = this.source.slice(this.start, this.current);
    const keyword = KEYWORDS[text];

    if (!keyword) {
      this.addToken(TokenType.Identifier);
      return;
    }

    switch (keyword) {
      case TokenType.True:
        this.addToken(TokenType.True, true);
        return;
      case TokenType.False:
        this.addToken(TokenType.False, false);
        return;
      case TokenType.Nil:
        this.addToken(TokenType.Nil, null);
        return;
      default:
        this.addToken(keyword);
    }
  }

  private number(): void {
    while (this.isDigit(this.peek())) {
      this.advance();
    }

    if (this.peek() === '.' && this.isDigit(this.peekNext())) {
      this.advance();
      while (this.isDigit(this.peek())) {
        this.advance();
      }
    }

    const lexeme = this.source.slice(this.start, this.current);
    this.addToken(TokenType.Number, Number.parseFloat(lexeme));
  }

  private string(): void {
    let value = '';
    let hasInterpolation = false;
    let closed = false;

    while (!this.isAtEnd()) {
      const char = this.peek();

      if (char === '"') {
        this.advance();
        closed = true;
        break;
      }

      if (char === '\\') {
        this.advance();
        if (this.isAtEnd()) {
          break;
        }
        const escaped = this.advance();
        value += this.decodeEscape(escaped);
        continue;
      }

      if (char === '$' && this.peekNext() === '{') {
        hasInterpolation = true;
        value += '${';
        this.advance();
        this.advance();
        let depth = 1;
        while (!this.isAtEnd() && depth > 0) {
          const interpChar = this.advance();
          value += interpChar;
          if (interpChar === '{') {
            depth += 1;
          } else if (interpChar === '}') {
            depth -= 1;
          } else if (interpChar === '\\' && !this.isAtEnd()) {
            value += this.advance();
          }
        }
        if (depth !== 0) {
          this.error('Unterminated string interpolation.');
        }
        continue;
      }

      value += this.advance();
    }

    if (!closed) {
      this.error('Unterminated string.');
    }

    this.addToken(hasInterpolation ? TokenType.StringInterp : TokenType.String, value);
  }

  private skipWhitespace(): void {
    while (!this.isAtEnd()) {
      const char = this.peek();
      if (char === ' ' || char === '\r' || char === '\t') {
        this.advance();
      } else {
        return;
      }
    }
  }

  private decodeEscape(char: string): string {
    switch (char) {
      case 'n':
        return '\n';
      case 't':
        return '\t';
      case '\\':
        return '\\';
      case '"':
        return '"';
      default:
        return char;
    }
  }

  private advance(): string {
    const char = this.source[this.current];
    this.current += 1;
    if (char === '\n') {
      this.line += 1;
      this.col = 1;
    } else {
      this.col += 1;
    }
    return char;
  }

  private peek(): string {
    return this.isAtEnd() ? '\0' : this.source[this.current];
  }

  private peekNext(): string {
    if (this.current + 1 >= this.source.length) {
      return '\0';
    }
    return this.source[this.current + 1];
  }

  private isAtEnd(): boolean {
    return this.current >= this.source.length;
  }

  private match(expected: string): boolean {
    if (this.isAtEnd()) {
      return false;
    }
    if (this.source[this.current] !== expected) {
      return false;
    }
    this.advance();
    return true;
  }

  private addToken(type: TokenType, literal: any = null): void {
    const location: SourceLocation = { line: this.tokenLine, col: this.tokenCol };
    this.tokens.push({
      type,
      lexeme: this.source.slice(this.start, this.current),
      literal,
      location,
    });
  }

  private isDigit(char: string): boolean {
    return char >= '0' && char <= '9';
  }

  private isIdentifierStart(char: string): boolean {
    return (char >= 'a' && char <= 'z') || (char >= 'A' && char <= 'Z') || char === '_';
  }

  private isIdentifierPart(char: string): boolean {
    return this.isIdentifierStart(char) || this.isDigit(char);
  }

  private error(message: string): never {
    throw new LexError(`${this.filename}: ${message}`, { line: this.tokenLine, col: this.tokenCol });
  }
}

export function tokenize(source: string, filename?: string): Token[] {
  return new Lexer(source, filename).tokenize();
}
