const env = require('./config/env');
const app = require('./app');
const { connectDatabase } = require('./config/database');
const { runBootstrap } = require('./modules/auth/bootstrap.service');

async function start() {
  await connectDatabase();
  await runBootstrap();
  app.listen(env.port, () => {
    console.log(`[server] SmartERP API running at http://localhost:${env.port}${env.apiPrefix}`);
  });
}

start();
