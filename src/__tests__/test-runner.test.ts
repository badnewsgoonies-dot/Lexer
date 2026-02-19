import { describe, it, expect } from 'vitest';
import { runTests } from '../tools/test-runner';

describe('test runner', () => {
  it('runs passing tests and reports results', () => {
    const source = `
fn suite_math() {
  it("adds numbers", test_adds)
}

fn test_adds() {
  expect(1 + 2).toBe(3)
}

describe("math", suite_math)
`;

    const results = runTests(source);
    expect(results).toHaveLength(1);
    expect(results[0].name).toBe('math');
    expect(results[0].passed).toBe(1);
    expect(results[0].failed).toBe(0);
  });

  it('runs failing tests and reports failures', () => {
    const source = `
fn suite_fail() {
  it("fails", test_fail)
}

fn test_fail() {
  expect_eq(1, 2)
}

describe("failure suite", suite_fail)
`;

    const results = runTests(source);
    expect(results).toHaveLength(1);
    expect(results[0].failed).toBe(1);
    expect(results[0].tests[0].passed).toBe(false);
    expect(results[0].tests[0].error).toBeDefined();
  });

  it('reports total test count through suite fields', () => {
    const source = `
fn suite_counts() {
  it("a", test_a)
  it("b", test_b)
}

fn test_a() { expect_truthy(true) }
fn test_b() { expect_truthy(true) }

describe("counts", suite_counts)
`;

    const results = runTests(source);
    expect(results[0].tests).toHaveLength(2);
    expect(results[0].passed + results[0].failed).toBe(2);
  });
});
