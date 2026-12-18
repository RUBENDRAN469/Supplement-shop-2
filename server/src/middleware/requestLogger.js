import morgan from 'morgan';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

const stream = {
  write: (message) => {
    logger.info(message.trim());
  },
};

export const requestLogger = morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev', {
  stream,
  skip: () => env.NODE_ENV === 'test',
});
