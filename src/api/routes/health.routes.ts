import { Router } from 'express';

const router = Router();

const SUPPLIER_BASE_URL = process.env.SUPPLIER_BASE_URL ?? 'http://localhost:3000';

async function checkSupplier(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(3000),
    });

    return response.ok;
  } catch {
    return false;
  }
}

router.get('/', async (_req, res) => {
  const [supplierA, supplierB] = await Promise.all([
    checkSupplier(`${SUPPLIER_BASE_URL}/supplierA/hotels?city=delhi`),
    checkSupplier(`${SUPPLIER_BASE_URL}/supplierB/hotels?city=delhi`),
  ]);

  const healthy = supplierA && supplierB;

  return res.status(healthy ? 200 : 503).json({
    status: healthy ? 'healthy' : 'degraded',
    suppliers: {
      supplierA: supplierA ? 'healthy' : 'unhealthy',
      supplierB: supplierB ? 'healthy' : 'unhealthy',
    },
  });
});

export default router;
