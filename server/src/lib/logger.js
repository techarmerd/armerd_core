import pino from 'pino';
import { config } from './config.js';

// One JSON log line per event in production (what log tools expect); readable lines in development.
export const logger = pino({
  level: config.logLevel,
  redact: { paths: ['req.headers.authorization', 'req.headers.cookie', 'req.headers["x-admin-reason"]'], censor: '[hidden]' },
  ...(config.prod ? {} : { transport: undefined })
});
