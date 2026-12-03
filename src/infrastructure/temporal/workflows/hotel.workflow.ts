import { log, proxyActivities } from '@temporalio/workflow';
import { ApplicationFailure } from '@temporalio/common';
import type * as hotelActivities from '../activities/hotel.activities.js';
import type * as redisActivities from '../activities/redis.activities.js';
import { compareHotelOffers } from './comparison.js';

import type {
  HotelOffersInput,
  HotelOffersResult,
  SupplierOutcomes,
} from '../../../types/hotel.types.js';

const { fetchSupplierAHotels, fetchSupplierBHotels } = proxyActivities<typeof hotelActivities>({
  startToCloseTimeout: '10 seconds',
  retry: {
    maximumAttempts: 2,
  },
});

const { saveHotelsToRedis } = proxyActivities<typeof redisActivities>({
  startToCloseTimeout: '10 seconds',
  retry: {
    maximumAttempts: 3,
  },
});

export async function hotelOfferWorkflow(input: HotelOffersInput): Promise<HotelOffersResult> {
  const suppliers: SupplierOutcomes = {
    A: { status: 'failed' },
    B: { status: 'failed' },
  };

  log.info('Hotel offer workflow started', {
    city: input.city,
  });
  const [resultA, resultB] = await Promise.allSettled([
    fetchSupplierAHotels(input.city),
    fetchSupplierBHotels(input.city),
  ]);

  log.info('Supplier requests completed', {
    city: input.city,
    supplierAStatus: resultA.status,
    supplierBStatus: resultB.status,
  });

  const hotelsA = resultA.status === 'fulfilled' ? resultA.value : [];

  const hotelsB = resultB.status === 'fulfilled' ? resultB.value : [];

  if (resultA.status === 'fulfilled') {
    suppliers.A = { status: 'ok', count: hotelsA.length };
  } else {
    suppliers.A = {
      status: 'failed',
      error: 'Supplier A request failed',
    };
  }

  if (resultB.status === 'fulfilled') {
    suppliers.B = { status: 'ok', count: hotelsB.length };
  } else {
    suppliers.B = {
      status: 'failed',
      error: 'Supplier B request failed',
    };
  }

  if (resultA.status === 'rejected' && resultB.status === 'rejected') {
    log.error('Both suppliers are unavailable', {
      city: input.city,
    });
    throw ApplicationFailure.create({
        message: 'Both suppliers are unavailable',
        type: 'SuppliersUnavailable',
        nonRetryable: true,
      });
  }

  const hotels = compareHotelOffers(hotelsA, hotelsB);

  let cached = false;

  try {
    await saveHotelsToRedis({
      city: input.city,
      hotels,
      degradedSuppliers: (
        Object.entries(suppliers) as [
          keyof SupplierOutcomes,
          SupplierOutcomes[keyof SupplierOutcomes],
        ][]
      )
        .filter(([, outcome]) => outcome.status === 'failed')
        .map(([id]) => id),
    });

    log.info('Hotel offers cached successfully', {
      city: input.city,
      count: hotels.length,
    });
    cached = true;
  } catch (error) {
    // Supplier results can still be returned if Redis is unavailable.
    cached = false;
    log.error('Failed to cache hotel offers', {
      city: input.city,
      error: String(error),
    });
  }

  log.info('Hotel offer workflow completed', {
    city: input.city,
    hotelCount: hotels.length,
    cached,
  });

  return {
    city: input.city,
    hotels,
    suppliers,
    cached,
  };
}
