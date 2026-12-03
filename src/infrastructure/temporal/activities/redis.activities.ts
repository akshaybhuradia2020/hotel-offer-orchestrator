import { redisClient } from '../../redis/redis.client.js';
import type { HotelOffer, SaveHotelsInput } from '../../../types/hotel.types.js';

export async function saveHotelsToRedis(input: SaveHotelsInput): Promise<void> {
  const key = `hotels:${input.city}`;

  const members = input.hotels.map((hotel) => ({
    score: hotel.price,
    value: JSON.stringify(hotel),
  }));

  await redisClient.del(key);

  if (members.length > 0) {
    await redisClient.zAdd(key, members);
  }

  await redisClient.expire(key, 3600);

  await redisClient.set(`hotels:${input.city}:cached`, '1', { EX: 3600 });
}

export async function getHotelsFromRedis(
  city: string,
  minPrice = 0,
  maxPrice = Number.POSITIVE_INFINITY,
): Promise<HotelOffer[]> {
  const key = `hotels:${city}`;

  const results = await redisClient.zRangeByScore(key, minPrice, maxPrice);

  return results.map((item) => JSON.parse(item) as HotelOffer);
}

export async function hasHotelsCache(city: string): Promise<boolean> {
  const markerExists = await redisClient.exists(`hotels:${city}:cached`);

  if (markerExists > 0) {
    return true;
  }

  const hotelsExist = await redisClient.exists(`hotels:${city}`);

  return hotelsExist > 0;
}
