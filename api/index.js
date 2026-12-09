process.env.NODE_ENV ||= 'production';
const { handler } = require('../apps/api/dist/serverless');

module.exports = handler;
