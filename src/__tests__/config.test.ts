import { describe, it, expect } from 'vitest';
import { parseConfig, defaultConfig } from '../tools/config';

describe('config', () => {
  it('returns default values when parsing empty config', () => {
    const config = parseConfig('{}');
    expect(config).toEqual(defaultConfig());
  });

  it('parses entry field', () => {
    const config = parseConfig('{"entry":"main.rune"}');
    expect(config.entry).toBe('main.rune');
  });

  it('returns default config object', () => {
    const config = defaultConfig();
    expect(config.entry).toBeDefined();
    expect(config.outDir).toBeDefined();
  });
});
