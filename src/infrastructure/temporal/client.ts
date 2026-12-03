import { Client, Connection } from '@temporalio/client';

const TEMPORAL_ADDRESS = process.env.TEMPORAL_ADDRESS ?? 'localhost:7233';

let temporalClient: Client | null = null;

export async function connectTemporal(): Promise<void> {
  if (temporalClient) {
    return;
  }

  const connection = await Connection.connect({
    address: TEMPORAL_ADDRESS,
  });

  temporalClient = new Client({
    connection,
    namespace: 'default',
  });

  console.log('Temporal Client connected successfully');
}

export function getTemporalClient(): Client {
  if (!temporalClient) {
    throw new Error('Temporal client is not connected');
  }

  return temporalClient;
}
