import type { SupplierHotel } from '../../../types/hotel.types.js';
import { logger } from '../../../config/logger.js';

const SUPPLIER_A_BASE_URL = process.env.SUPPLIER_A_BASE_URL ?? 'http://localhost:3000/supplierA';

const SUPPLIER_B_BASE_URL = process.env.SUPPLIER_B_BASE_URL ?? 'http://localhost:3000/supplierB';

async function fetchSupplierHotels(
  supplier: 'A' | 'B',
  baseUrl: string,
  city: string,
): Promise<SupplierHotel[]> {
  const url = `${baseUrl}/hotels?city=${encodeURIComponent(city)}`;

  logger.info({ supplier, city }, 'Fetching hotels from supplier');

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      throw new Error(`Supplier ${supplier} returned HTTP ${response.status}`);
    }

    const hotels = (await response.json()) as SupplierHotel[];

    logger.info({ supplier, city, count: hotels.length }, 'Supplier request completed');

    return hotels;
  } catch (error) {
    logger.error({ supplier, city, err: error }, 'Supplier request failed');

    throw error;
  }
}

export async function fetchSupplierAHotels(city: string): Promise<SupplierHotel[]> {
  return fetchSupplierHotels('A', SUPPLIER_A_BASE_URL, city);
}

export async function fetchSupplierBHotels(city: string): Promise<SupplierHotel[]> {
  return fetchSupplierHotels('B', SUPPLIER_B_BASE_URL, city);
}
