declare module 'node:fs' {
  export function readFileSync(path: string, encoding: string): string;
}

declare module 'node:path' {
  export function dirname(path: string): string;
  export function resolve(...paths: string[]): string;
}

declare module 'node:url' {
  export function pathToFileURL(path: string): { href: string };
}

declare module 'node:readline' {
  export interface ReadLineInterface {
    setPrompt(prompt: string): void;
    prompt(): void;
    close(): void;
    on(event: 'line', listener: (line: string) => void): ReadLineInterface;
    on(event: 'close', listener: () => void): ReadLineInterface;
  }

  export function createInterface(options: {
    input: any;
    output: any;
    terminal?: boolean;
  }): ReadLineInterface;
}

declare namespace NodeJS {
  interface ReadableStream {}

  interface WritableStream {
    write(chunk: string): void;
  }
}

declare const process: {
  argv: string[];
  stdin: NodeJS.ReadableStream;
  stdout: NodeJS.WritableStream;
  stderr: NodeJS.WritableStream;
  exitCode?: number;
};
