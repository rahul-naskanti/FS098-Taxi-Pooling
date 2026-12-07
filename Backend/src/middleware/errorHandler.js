const AppError = require('../utils/AppError');
const { ZodError } = require('zod');

const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;
  error.statusCode = err.statusCode || (res.statusCode && res.statusCode !== 200 ? res.statusCode : 500);

  // Zod Validation Error (if passed directly)
  if (err instanceof ZodError || err.name === 'ZodError') {
    const issues = err.issues || err.errors || [];
    const fieldErrors = Array.isArray(issues) ? issues.map((e) => ({
      field: e.path && e.path.length > 0 ? e.path.join('.') : 'payload',
      message: e.message
    })) : [];
    const message = `Validation Error: ${fieldErrors.map((e) => e.message).join(', ')}`;
    error = new AppError(message, 400, fieldErrors);
  }

  // Mongoose Bad ObjectId (CastError)
  if (err.name === 'CastError') {
    const message = `Resource not found with invalid id format: ${err.value}`;
    error = new AppError(message, 404);
  }

  // Mongoose Duplicate Key Error (11000)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    const message = `A record with this ${field} already exists.`;
    error = new AppError(message, 400);
  }

  // Multer File Upload Errors
  if (err.name === 'MulterError') {
    const field = err.field || 'file';
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'File size exceeds the 5 MB limit.'
        : err.message || 'File upload failed.';
    error = new AppError(message, 400, [{ field, message }]);
  }

  // Mongoose Validation Error
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map((val) => val.message).join(', ');
    error = new AppError(message, 400);
  }

  // JWT Verification Errors
  if (err.name === 'JsonWebTokenError') {
    error = new AppError('Invalid token authentication signature.', 401);
  }
  if (err.name === 'TokenExpiredError') {
    error = new AppError('Authentication token expired.', 401);
  }

  const statusCode = error.statusCode || 500;
  const isProd = process.env.NODE_ENV === 'production';

  console.error(`💥 Error Caught [${statusCode}]: ${error.message}`);

  res.status(statusCode).json({
    success: false,
    message: error.message || 'Internal Server Error',
    ...(error.errors && { errors: error.errors }),
    ...(!isProd && { stack: err.stack })
  });
};

module.exports = errorHandler;
