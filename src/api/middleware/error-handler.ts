import type { ErrorRequestHandler } from 'express';
import { logger } from '../../config/logger.js';
import { AppError } from '../../errors/app-error.js';

export const errorHandler: ErrorRequestHandler = (
  error,
  req,
  res,
  _next,
) => {
  const statusCode =
    error instanceof AppError ? error.statusCode : 500;

  const message =
    statusCode >= 500
      ? 'Internal server error'
      : error.message;

  logger.error(
    { err: error, statusCode, requestId: req.id },
    'Request failed',
  );

  res.status(statusCode).json({
    message,
    requestId: req.id,
  });
};