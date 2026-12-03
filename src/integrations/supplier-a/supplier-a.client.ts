import { Router } from 'express';
import type { SupplierHotel } from '../../types/hotel.types.js';

const router = Router();

const hotels: SupplierHotel[] = [
  {
    hotelId: 'a1',
    name: 'Holtin',
    price: 6000,
    city: 'delhi',
    commissionPct: 10,
  },
  {
    hotelId: 'a2',
    name: 'Radison',
    price: 5900,
    city: 'delhi',
    commissionPct: 13,
  },
  {
    hotelId: 'a3',
    name: 'Taj Palace',
    price: 12000,
    city: 'delhi',
    commissionPct: 15,
  },
];

router.get('/hotels', (req, res) => {
    if (process.env.SUPPLIER_A_DOWN === 'true') {
        return res.status(503).json({
          message: 'Supplier A is unavailable',
        });
      }

  const city = String(req.query.city ?? '')
    .trim()
    .toLowerCase();

  if (!city) {
    return res.status(400).json({
      message: 'City query parameter is required',
    });
  }

  const result = hotels.filter((hotel) => hotel.city === city);

  return res.status(200).json(result);
});

export default router;
