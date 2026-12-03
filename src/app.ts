import express, { type Express } from 'express';

import supplierARoutes from './integrations/supplier-a/supplier-a.client.js';
import supplierBRoutes from './integrations/supplier-b/supplier-b.client.js';

import hotelRoutes from './api/routes/hotel.routes.js';
import healthRoutes from './api/routes/health.routes.js';
import { httpLogger } from './api/middleware/logger.js';
import { errorHandler } from './api/middleware/error-handler.js';

export const app: Express = express();

// Middleware
app.use(httpLogger);
app.use(express.json());

// Routes
app.use('/supplierA', supplierARoutes);
app.use('/supplierB', supplierBRoutes);
app.use('/api', hotelRoutes);
app.use('/health', healthRoutes);
app.use(errorHandler);