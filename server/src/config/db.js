import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let connectionPromise = null;
let listenersAttached = false;

export const getDatabaseStatus = () => {
  return READY_STATE_LABELS[mongoose.connection.readyState] || 'unknown';
};

export const connectDatabase = async () => {
  if (!env.MONGODB_URI) {
    logger.warn('MONGODB_URI is not configured; skipping database connection in development mode.');
    return false;
  }

  if (mongoose.connection.readyState === 1) {
    return true;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  if (!listenersAttached) {
    listenersAttached = true;

    mongoose.connection.on('connected', () => {
      logger.info('MongoDB connected successfully.');
    });

    mongoose.connection.on('error', (err) => {
      logger.error('MongoDB connection error.', { error: err.message });
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected.');
    });
  }

  connectionPromise = mongoose
    .connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    })
    .then(() => true)
    .catch((err) => {
      connectionPromise = null;
      if (env.NODE_ENV === 'production') {
        logger.error('Failed to connect to MongoDB in production.', { error: err.message });
        throw err;
      }
      logger.warn('MongoDB connection unavailable; server starting without active DB connection.', {
        error: err.message,
      });
      return false;
    });

  return connectionPromise;
};

export const disconnectDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
};
