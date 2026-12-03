import type { SupplierHotel, HotelOffer, SupplierId } from '../../../types/hotel.types.js';
import { supplierLabel } from '../../../types/hotel.types.js';

export function compareHotelOffers(
  supplierAHotels: SupplierHotel[],
  supplierBHotels: SupplierHotel[],
): HotelOffer[] {
  const bestOffers = new Map<
    string,
    {
      hotel: HotelOffer;
      supplier: SupplierId;
    }
  >();

  const allHotels = [
    ...supplierAHotels.map((hotel) => ({
      hotel,
      supplier: 'A' as const,
    })),
    ...supplierBHotels.map((hotel) => ({
      hotel,
      supplier: 'B' as const,
    })),
  ];

  for (const { hotel, supplier } of allHotels) {
    const key = hotel.name.trim().toLowerCase();

    const existing = bestOffers.get(key);

    if (!existing || hotel.price < existing.hotel.price) {
      bestOffers.set(key, {
        hotel: {
          name: hotel.name,
          price: hotel.price,
          supplier: supplierLabel(supplier),
          commissionPct: hotel.commissionPct,
        },
        supplier,
      });
    }
  }

  return Array.from(bestOffers.values()).map((item) => item.hotel);
}
