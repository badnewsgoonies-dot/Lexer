export interface DocEntry {
  name: string;
  kind: 'function' | 'class' | 'variable';
  description: string;
  params?: string[];
  returnType?: string;
}

function parseFunctionDeclaration(line: string, description: string): DocEntry | null {
  const match = /^fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*(?::\s*([A-Za-z_][A-Za-z0-9_]*))?/.exec(
    line,
  );

  if (!match) {
    return null;
  }

  const [, name, rawParams, returnType] = match;
  const params = rawParams
    .split(',')
    .map((param) => param.trim())
    .filter((param) => param.length > 0)
    .map((param) => param.split(':')[0].trim());

  const entry: DocEntry = {
    name,
    kind: 'function',
    description,
    params,
  };

  if (returnType) {
    entry.returnType = returnType;
  }

  return entry;
}

function parseClassDeclaration(line: string, description: string): DocEntry | null {
  const match = /^class\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(line);
  if (!match) {
    return null;
  }

  return {
    name: match[1],
    kind: 'class',
    description,
  };
}

function parseVariableDeclaration(line: string, description: string): DocEntry | null {
  const match = /^(let|const)\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(line);
  if (!match) {
    return null;
  }

  return {
    name: match[2],
    kind: 'variable',
    description,
  };
}

function parseDeclaration(line: string, description: string): DocEntry | null {
  return (
    parseFunctionDeclaration(line, description) ??
    parseClassDeclaration(line, description) ??
    parseVariableDeclaration(line, description)
  );
}

export function generateDocs(source: string): DocEntry[] {
  const lines = source.split(/\r?\n/);
  const docs: DocEntry[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();

    if (!line.startsWith('///')) {
      i += 1;
      continue;
    }

    const commentLines: string[] = [];
    while (i < lines.length && lines[i].trim().startsWith('///')) {
      commentLines.push(lines[i].replace(/^\s*\/\/\/\s?/, '').trim());
      i += 1;
    }

    while (i < lines.length) {
      const nextLine = lines[i].trim();
      if (nextLine.length === 0 || nextLine.startsWith('//')) {
        i += 1;
        continue;
      }
      break;
    }

    if (i >= lines.length) {
      break;
    }

    const declarationLine = lines[i].trim();
    const description = commentLines.join('\n').trim();
    const entry = parseDeclaration(declarationLine, description);
    if (entry) {
      docs.push(entry);
    }

    i += 1;
  }

  return docs;
}
