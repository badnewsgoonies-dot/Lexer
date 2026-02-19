import { describe, it, expect } from 'vitest';
import { generateDocs } from '../tools/doc-gen';

describe('doc generator', () => {
  it('extracts function documentation from /// comments', () => {
    const source = `
/// Adds two numbers.
fn add(a, b): Number {
  return a + b
}
`;

    const docs = generateDocs(source);
    expect(docs).toHaveLength(1);
    expect(docs[0]).toEqual({
      name: 'add',
      kind: 'function',
      description: 'Adds two numbers.',
      params: ['a', 'b'],
      returnType: 'Number',
    });
  });

  it('extracts class documentation', () => {
    const source = `
/// A simple user object.
class User {
}
`;

    const docs = generateDocs(source);
    expect(docs).toHaveLength(1);
    expect(docs[0].name).toBe('User');
    expect(docs[0].kind).toBe('class');
  });

  it('returns empty array for source with no doc comments', () => {
    const docs = generateDocs('fn add(a, b) { return a + b }');
    expect(docs).toEqual([]);
  });
});
