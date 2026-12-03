import { Client, Connection } from '@temporalio/client';

let temporalClient: Client | null = null;

export async function connectTemporal(): Promise<void> {
  if (temporalClient) {
    return;
  }

  const connection = await Connection.connect({
    address: process.env.TEMPORAL_ADDRESS,
  });

  temporalClient = new Client({
    connection,
    namespace: process.env.TEMPORAL_NAMESPACE,
  });

  console.log('Temporal Client connected successfully');
}

export function getTemporalClient(): Client {
  if (!temporalClient) {
    throw new Error('Temporal client is not connected');
  }

  return temporalClient;
}
