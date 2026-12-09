import { vi } from 'vitest';
import { buildValidEnv } from '../src/config/env.fixture';

for (const [name, value] of Object.entries(buildValidEnv())) {
  vi.stubEnv(name, value);
}
vi.stubEnv('NODE_ENV', 'test');
