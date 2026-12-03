import { NativeConnection, Worker } from '@temporalio/worker';
import { fileURLToPath } from 'node:url';

import * as hotelActivities from './activities/hotel.activities.js';
import * as redisActivities from './activities/redis.activities.js';
import * as comparisonActivities from './workflows/comparison.js';

import { connectRedis } from '../redis/redis.client.js';

const TEMPORAL_ADDRESS = process.env.TEMPORAL_ADDRESS ?? 'localhost:7233';

const TASK_QUEUE = process.env.TEMPORAL_TASK_QUEUE ?? 'hotel-offer-queue';

const workflowsPath =
  process.env.NODE_ENV === 'production'
    ? fileURLToPath(new URL('./workflows/hotel.workflow.js', import.meta.url))
    : fileURLToPath(new URL('./workflows/hotel.workflow.ts', import.meta.url));

async function runWorker(): Promise<void> {
  await connectRedis();
  const connection = await NativeConnection.connect({
    address: TEMPORAL_ADDRESS,
  });

  const worker = await Worker.create({
    connection,
    namespace: 'default',
    taskQueue: TASK_QUEUE,

    workflowsPath: workflowsPath,

    activities: {
      ...hotelActivities,
      ...redisActivities,
      ...comparisonActivities,
    },
  });

  console.log(`Temporal Worker listening on ${TASK_QUEUE}`);

  await worker.run();
}

runWorker().catch((error: unknown) => {
  console.error('Temporal Worker failed:', error);
  process.exit(1);
});
