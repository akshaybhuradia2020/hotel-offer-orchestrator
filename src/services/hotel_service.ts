import { getTemporalClient } from '../infrastructure/temporal/client.js';
import { getHotelsFromRedis, hasHotelsCache } from '../infrastructure/temporal/activities/redis.activities.js';
import { hotelOfferWorkflow } from '../infrastructure/temporal/workflows/hotel.workflow.js';
import type { HotelOffer } from '../types/hotel.types.js';
import { logger } from '../config/logger.js';
import { AppError } from '../errors/app-error.js';

const TEMPORAL_TASK_QUEUE = process.env.TEMPORAL_TASK_QUEUE ?? '';

export async function getHotelOffers(city: string, minPrice: number, maxPrice: number): Promise<HotelOffer[]> {
    logger.info({ city }, 'Getting hotel offers for city');
    const cacheExists = await hasHotelsCache(city);
    try {
     if (!cacheExists) {
        const client = getTemporalClient();
        const result = await client.workflow.execute(
             hotelOfferWorkflow,
             {
               taskQueue: TEMPORAL_TASK_QUEUE,
               workflowId: `hotel-offers-${city}-${Date.now()}`,
               args: [{ city }],
             },
        );
        logger.info(
            {
              city,
              hotelCount: result.hotels.length,
              cached: result.cached,
              suppliers: result.suppliers,
            },
            'Temporal workflow completed',
          );     
    }else {
        logger.info({ city }, 'Hotels cache exists for city');
     }
     const filteredHotels = await getHotelsFromRedis(
        city,
        minPrice,
        maxPrice,
    );
     return filteredHotels;
    } catch (error) {
        logger.error({ err: error, city }, 'Temporal workflow failed');
        throw new AppError('Unable to retrieve hotel offers', 503);
    }
}
   