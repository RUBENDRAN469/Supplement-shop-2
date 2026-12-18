import { ApiError } from '../utils/ApiError.js';

export const validateRequest = (schemas) => (req, _res, next) => {
  try {
    if (schemas.params) {
      req.params = schemas.params.parse(req.params);
    }
    if (schemas.query) {
      req.query = schemas.query.parse(req.query);
    }
    if (schemas.body) {
      req.body = schemas.body.parse(req.body);
    }
    return next();
  } catch (error) {
    if (error.name === 'ZodError') {
      const formattedErrors = error.errors.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new ApiError(400, 'Request validation failed', formattedErrors));
    }
    return next(error);
  }
};
