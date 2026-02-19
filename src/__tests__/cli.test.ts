import { it, expect } from 'vitest';

it('cli module exists', async () => {
  const mod = await import('../tools/cli');
  expect(mod).toBeDefined();
});
