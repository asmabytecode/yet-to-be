import { createConfig } from '@yet-to-be/eslint-config';

export default createConfig({
  tsconfigRootDir: import.meta.dirname,
  allowProcessEnvIn: ['src/config/**/*.ts', 'prisma/**/*.ts'],
});
