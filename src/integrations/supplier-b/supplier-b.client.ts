import { Router } from 'express';
import type { SupplierHotel } from '../../types/hotel.types.js';

const router = Router();

const hotels: SupplierHotel[] = [
  {
    hotelId: 'b1',
    name: 'Holtin',
    price: 5340,
    city: 'delhi',
    commissionPct: 20,
  },
  {
    hotelId: 'b2',
    name: 'Radison',
    price: 6200,
    city: 'delhi',
    commissionPct: 12,
  },
  {
    hotelId: 'b3',
    name: 'The Leela',
    price: 15000,
    city: 'delhi',
    commissionPct: 18,
  },
];

router.get('/hotels', (req, res) => {
  if (process.env.SUPPLIER_B_DOWN === 'true') {
    return res.status(503).json({
      message: 'Supplier B is unavailable',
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
