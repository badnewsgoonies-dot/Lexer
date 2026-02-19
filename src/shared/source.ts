export interface SourceLocation {
  line: number;
  col: number;
}

export interface Span {
  start: SourceLocation;
  end: SourceLocation;
}

export class SourceFile {
  public readonly name: string;
  public readonly content: string;

  public constructor(name: string, content: string) {
    this.name = name;
    this.content = content;
  }

  public getLine(n: number): string | undefined {
    if (n < 1) {
      return undefined;
    }

    const lines = this.content.split(/\r?\n/);
    return lines[n - 1];
  }
}
