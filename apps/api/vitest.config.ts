export default {
  test: {
    environment: 'node',
    include: ['src/**/*.spec.ts', 'test/**/*.spec.ts'],
    setupFiles: ['./test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'lcov'],
      include: ['src/**/*.ts'],
      exclude: [
        'src/main.ts',
        'src/cli/**',
        'src/generated/**',
        'src/**/*.fixture.ts',
        'src/**/*.spec.ts',
      ],
      thresholds: {
        lines: 80,
        statements: 80,
        functions: 80,
        branches: 75,
        'src/auth/**': { lines: 90, statements: 90 },
        'src/infra/crypto/**': { lines: 90, statements: 90 },
        'src/modules/iam/**': { lines: 90, statements: 90 },
        'src/modules/audit/**': { lines: 90, statements: 90 },
        'src/database/audit-*.ts': { lines: 90, statements: 90 },
      },
    },
  },
};
