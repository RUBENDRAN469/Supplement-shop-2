import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

export const getDatabaseStatus = () => {
  return READY_STATE_LABELS[mongoose.connection.readyState] || 'unknown';
};

export const connectDatabase = async () => {
  if (!env.MONGODB_URI) {
    logger.warn('MONGODB_URI is not configured; skipping database connection in development mode.');
    return false;
  }

  mongoose.connection.on('connected', () => {
    logger.info('MongoDB connected successfully.');
  });

  mongoose.connection.on('error', (err) => {
    logger.error('MongoDB connection error.', { error: err.message });
  });

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected.');
  });

  try {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    return true;
  } catch (err) {
    if (env.NODE_ENV === 'production') {
      logger.error('Failed to connect to MongoDB in production. Exiting.', { error: err.message });
      throw err;
    }
    logger.warn('MongoDB connection unavailable; server starting without active DB connection.', {
      error: err.message,
    });
    return false;
  }
};

export const disconnectDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
};
