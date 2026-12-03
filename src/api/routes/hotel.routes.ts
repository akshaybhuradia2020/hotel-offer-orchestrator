import { Router } from 'express';
import { getHotelOffers } from '../../services/hotel_service.js';

const router = Router();

router.get('/hotels', async (req, res, next) => {
  try {
    // 1. Validate city
    const city = String(req.query.city ?? '')
      .trim()
      .toLowerCase();

    if (!city) {
      return res.status(400).json({
        message: 'City query parameter is required',
      });
    }

    // 2. Validate min price and max price
    const minPrice = Number(req.query.minPrice ?? 0);
    const maxPrice = Number(req.query.maxPrice ?? Number.POSITIVE_INFINITY);
    if (isNaN(minPrice) || isNaN(maxPrice)) {
      return res.status(400).json({
        message: 'Min price and max price must be numbers',
      });
    }

    if (minPrice > maxPrice) {
      return res.status(400).json({
        message: 'minPrice cannot be greater than maxPrice',
      });
    }

    const hotels = await getHotelOffers(city, minPrice, maxPrice);
    return res.status(200).json(hotels);
  } catch (error) {
    next(error);
  }
});

export default router;
