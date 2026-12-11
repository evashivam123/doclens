const config = require('./config/env');
const { connectMongo, closeMongo } = require('./db/mongo');
const createApp = require('./app');

async function start() {
  await connectMongo(config.mongoUri, config.mongoDb);
  const server = createApp(config).listen(config.port, () => {
    console.log(`Auth API listening on port ${config.port}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await closeMongo();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((error) => {
  console.error('Failed to start auth API:', error);
  process.exit(1);
});
