// Vercel Function: увесь API в одній функції. Код — apps/api/src/serverless.ts.
// Без NODE_ENV застосунок вважав би себе локальним і пропустив production-перевірки.
process.env.NODE_ENV ||= 'production';
const { handler } = require('../apps/api/dist/serverless');

module.exports = handler;
