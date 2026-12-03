import pino from 'pino';

export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  // Never log secrets
  redact: ['req.headers.authorization', 'req.headers.cookie', '*.password'],
  // Pretty output only in development; plain JSON in production
  transport:
    process.env.NODE_ENV !== 'production'
      ? {
          target: 'pino-pretty',
          options: {
            colorize: true,
            singleLine: true,
            ignore: 'req,res,reqId,pid,hostname',
          },
        }
      : undefined,
});
