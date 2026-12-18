import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getHealthStatus } from '../services/health.service.js';

export const checkHealth = asyncHandler(async (_req, res) => {
  const health = getHealthStatus();
  res.status(200).json(new ApiResponse(200, 'Service is healthy', health));
});
