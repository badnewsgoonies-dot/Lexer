import type { SourceLocation } from './source.js';

export enum TokenType {
  Number = 'Number',
  String = 'String',
  True = 'True',
  False = 'False',
  Nil = 'Nil',

  Identifier = 'Identifier',

  Let = 'Let',
  Const = 'Const',
  Fn = 'Fn',
  Return = 'Return',
  If = 'If',
  Else = 'Else',
  While = 'While',
  For = 'For',
  In = 'In',
  Class = 'Class',
  Self = 'Self',
  Import = 'Import',
  From = 'From',
  Export = 'Export',
  Describe = 'Describe',
  It = 'It',
  Expect = 'Expect',
  Range = 'Range',

  Plus = 'Plus',
  Minus = 'Minus',
  Star = 'Star',
  Slash = 'Slash',
  Percent = 'Percent',
  Equal = 'Equal',
  EqualEqual = 'EqualEqual',
  BangEqual = 'BangEqual',
  Less = 'Less',
  LessEqual = 'LessEqual',
  Greater = 'Greater',
  GreaterEqual = 'GreaterEqual',
  Bang = 'Bang',
  And = 'And',
  Or = 'Or',
  PlusEqual = 'PlusEqual',
  MinusEqual = 'MinusEqual',
  StarEqual = 'StarEqual',
  SlashEqual = 'SlashEqual',
  Question = 'Question',

  LeftParen = 'LeftParen',
  RightParen = 'RightParen',
  LeftBrace = 'LeftBrace',
  RightBrace = 'RightBrace',
  LeftBracket = 'LeftBracket',
  RightBracket = 'RightBracket',
  Comma = 'Comma',
  Dot = 'Dot',
  Colon = 'Colon',
  Semicolon = 'Semicolon',
  Arrow = 'Arrow',
  DotDot = 'DotDot',
  HashBracket = 'HashBracket',

  StringInterp = 'StringInterp',
  EOF = 'EOF',
  Newline = 'Newline',
}

export interface Token {
  type: TokenType;
  lexeme: string;
  literal: any;
  location: SourceLocation;
}
