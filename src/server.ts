import 'dotenv/config';
import { app } from './app.js';
import { connectRedis } from './infrastructure/redis/redis.client.js';
import { connectTemporal } from './infrastructure/temporal/client.js';

const PORT = process.env.PORT || 3000;

async function startServer(): Promise<void> {
  await connectRedis();
  await connectTemporal();
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Application startup failed:', error);
  process.exit(1);
});
