import { pinoHttp } from 'pino-http';
import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { logger } from '../../config/logger.js';

export const httpLogger = pinoHttp<Request, Response>({
  logger,

  customSuccessObject: () => ({}),
  customErrorObject: () => ({}),

  genReqId: (_req, res) => {
    const requestId = randomUUID();
    res.setHeader('X-Request-Id', requestId);
    return requestId;
  },

  quietReqLogger: false,
  quietResLogger: false,

  customLogLevel: (_req, res, err) => {
    if (err || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },

  customSuccessMessage: (req, res, responseTime) =>
    `${req.method} ${req.originalUrl.split('?')[0]} ${res.statusCode} ${responseTime}ms | requestId=${req.id}`,

  customErrorMessage: (req, res) =>
    `${req.method} ${req.originalUrl.split('?')[0]} ${res.statusCode} | requestId=${req.id}`,
});
