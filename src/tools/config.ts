export interface RuneConfig {
  entry?: string;
  outDir?: string;
  indent?: number;
  lint?: { rules?: Record<string, boolean> };
  test?: { pattern?: string };
  bundle?: { minify?: boolean };
}

const DEFAULT_CONFIG: Required<RuneConfig> = {
  entry: 'main.rune',
  outDir: 'dist',
  indent: 2,
  lint: {
    rules: {},
  },
  test: {
    pattern: '**/*.test.rune',
  },
  bundle: {
    minify: false,
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cloneDefaultConfig(): RuneConfig {
  return {
    entry: DEFAULT_CONFIG.entry,
    outDir: DEFAULT_CONFIG.outDir,
    indent: DEFAULT_CONFIG.indent,
    lint: {
      rules: { ...DEFAULT_CONFIG.lint.rules },
    },
    test: {
      pattern: DEFAULT_CONFIG.test.pattern,
    },
    bundle: {
      minify: DEFAULT_CONFIG.bundle.minify,
    },
  };
}

function validateRules(rules: unknown): Record<string, boolean> {
  if (!isRecord(rules)) {
    throw new Error('Config lint.rules must be an object.');
  }

  const validated: Record<string, boolean> = {};
  for (const [key, value] of Object.entries(rules)) {
    if (typeof value !== 'boolean') {
      throw new Error(`Config lint.rules.${key} must be a boolean.`);
    }
    validated[key] = value;
  }

  return validated;
}

export function defaultConfig(): RuneConfig {
  return cloneDefaultConfig();
}

export function parseConfig(json: string): RuneConfig {
  const parsed: unknown = JSON.parse(json);
  if (!isRecord(parsed)) {
    throw new Error('Config JSON must be an object.');
  }

  const config = cloneDefaultConfig();

  if ('entry' in parsed) {
    if (typeof parsed.entry !== 'string') {
      throw new Error('Config entry must be a string.');
    }
    config.entry = parsed.entry;
  }

  if ('outDir' in parsed) {
    if (typeof parsed.outDir !== 'string') {
      throw new Error('Config outDir must be a string.');
    }
    config.outDir = parsed.outDir;
  }

  if ('indent' in parsed) {
    if (typeof parsed.indent !== 'number' || !Number.isInteger(parsed.indent) || parsed.indent < 0) {
      throw new Error('Config indent must be a non-negative integer.');
    }
    config.indent = parsed.indent;
  }

  if ('lint' in parsed) {
    if (!isRecord(parsed.lint)) {
      throw new Error('Config lint must be an object.');
    }

    const lintRules = 'rules' in parsed.lint ? validateRules(parsed.lint.rules) : {};
    config.lint = {
      rules: {
        ...DEFAULT_CONFIG.lint.rules,
        ...lintRules,
      },
    };
  }

  if ('test' in parsed) {
    if (!isRecord(parsed.test)) {
      throw new Error('Config test must be an object.');
    }

    if ('pattern' in parsed.test && typeof parsed.test.pattern !== 'string') {
      throw new Error('Config test.pattern must be a string.');
    }

    config.test = {
      pattern:
        'pattern' in parsed.test
          ? (parsed.test.pattern as string | undefined)
          : DEFAULT_CONFIG.test.pattern,
    };
  }

  if ('bundle' in parsed) {
    if (!isRecord(parsed.bundle)) {
      throw new Error('Config bundle must be an object.');
    }

    if ('minify' in parsed.bundle && typeof parsed.bundle.minify !== 'boolean') {
      throw new Error('Config bundle.minify must be a boolean.');
    }

    config.bundle = {
      minify:
        'minify' in parsed.bundle
          ? (parsed.bundle.minify as boolean | undefined)
          : DEFAULT_CONFIG.bundle.minify,
    };
  }

  return config;
}
