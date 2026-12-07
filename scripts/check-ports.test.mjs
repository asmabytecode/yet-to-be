import { createServer } from 'node:net';
import { describe, expect, it } from 'vitest';
import { busyPorts, explain } from './check-ports.mjs';

describe('check-ports', () => {
  it('бачить зайнятий порт і не бачить звільнений', async () => {
    const server = createServer();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    expect(await busyPorts([port])).toEqual([port]);
    await new Promise((resolve) => server.close(resolve));
    expect(await busyPorts([port])).toEqual([]);
  });

  it('називає лише зайняті порти', () => {
    const text = explain([5174]);
    expect(text).toContain('5174 — адмінка');
    expect(text).not.toContain('3000');
  });
});
