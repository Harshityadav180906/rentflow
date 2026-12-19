const createApp = require('./app');
const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { startCronJobs, stopCronJobs } = require('./services/cronService');
const { initFirebaseIfConfigured } = require('./services/pushService');

let server;

const start = async () => {
  try {
    await connectDB();
    initFirebaseIfConfigured();

    const app = createApp();
    server = app.listen(env.port, () => {
      console.log(`==================================================`);
      console.log(` ${env.appName} Backend API running on port ${env.port}`);
      console.log(` Environment : ${env.nodeEnv}`);
      console.log(` Timezone    : ${env.timezone}`);
      console.log(` Health URL  : http://localhost:${env.port}/api/health`);
      console.log(`==================================================`);
    });

    startCronJobs();
  } catch (err) {
    console.error('[FATAL] Failed to start RentFlow backend:', err);
    process.exit(1);
  }
};

const shutdown = async (signal) => {
  console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
  stopCronJobs();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  console.error('[Server] Unhandled promise rejection:', reason);
});

start();
