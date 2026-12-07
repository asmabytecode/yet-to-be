// Перед `pnpm dev`: якщо порти вже зайняті (зазвичай іншим запуском), пояснити це одразу,
// а не падати посеред виводу turbo.
//   node scripts/check-ports.mjs
import { connect } from 'node:net';

const PORTS = [
  [3000, 'API'],
  [5173, 'сайт'],
  [5174, 'адмінка'],
];

function answers(port, host) {
  return new Promise((resolve) => {
    const socket = connect({ port, host });
    const done = (busy) => {
      socket.destroy();
      resolve(busy);
    };
    socket.setTimeout(1000, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
}

/** Vite слухає ::1, а API — 0.0.0.0, тому перевіряємо обидві адреси. */
export async function busyPorts(ports, hosts = ['127.0.0.1', '::1']) {
  const busy = await Promise.all(
    ports.map(async (port) =>
      (await Promise.all(hosts.map((h) => answers(port, h)))).some(Boolean),
    ),
  );
  return ports.filter((_, index) => busy[index]);
}

export function explain(busy) {
  const list = PORTS.filter(([port]) => busy.includes(port))
    .map(([port, name]) => `  ${port} — ${name}`)
    .join('\n');
  return [
    'Порти вже зайняті:',
    list,
    '',
    'Найімовірніше, проєкт уже запущений: відкрийте http://localhost:5173',
    'Щоб запустити заново, спершу зупиніть попередній запуск (Ctrl+C у його терміналі).',
    'Якщо того термінала немає, знайдіть процес: netstat -ano | findstr :5173',
    'і завершіть його: taskkill /F /PID <номер>   (у Git Bash: taskkill //F //PID <номер>)',
  ].join('\n');
}

const isMain = process.argv[1]?.endsWith('check-ports.mjs');
if (isMain) {
  const busy = await busyPorts(PORTS.map(([port]) => port));
  if (busy.length > 0) {
    console.error(explain(busy));
    process.exit(1);
  }
}
