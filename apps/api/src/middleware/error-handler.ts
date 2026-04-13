import { Request, Response, NextFunction } from 'express'

export interface ApiError extends Error {
  statusCode?: number
  code?: string
}

export class AppError extends Error implements ApiError {
  public statusCode: number
  public code: string

  constructor(message: string, statusCode: number = 500, code: string = 'INTERNAL_ERROR') {
    super(message)
    this.statusCode = statusCode
    this.code = code
    this.name = 'AppError'
  }
}

export function errorHandler(
  error: ApiError,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // Default error response
  let statusCode = error.statusCode || 500
  let code = error.code || 'INTERNAL_ERROR'
  let message = error.message || 'Internal server error'

  // Handle specific error types
  if (error.name === 'ValidationError') {
    statusCode = 400
    code = 'VALIDATION_ERROR'
  } else if (error.name === 'CastError') {
    statusCode = 400
    code = 'INVALID_ID'
    message = 'Invalid ID format'
  } else if (error.name === 'NotFoundError') {
    statusCode = 404
    code = 'NOT_FOUND'
    message = 'Resource not found'
  } else if (error.name === 'UnauthorizedError') {
    statusCode = 401
    code = 'UNAUTHORIZED'
    message = 'Unauthorized access'
  } else if (error.name === 'ForbiddenError') {
    statusCode = 403
    code = 'FORBIDDEN'
    message = 'Access forbidden'
  }

  // Log error for debugging
  console.error(`[${new Date().toISOString()}] ${req.method} ${req.path} - ${statusCode}: ${message}`, error)

  // Send error response
  res.status(statusCode).json({
    error: message,
    code,
    ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
  })
}

export function notFoundHandler(req: Request, res: Response, next: NextFunction): void {
  const error = new AppError(`Route ${req.originalUrl} not found`, 404, 'NOT_FOUND')
  next(error)
}

export function asyncHandler(fn: Function) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}

// Common error creators
export const createValidationError = (message: string) => new AppError(message, 400, 'VALIDATION_ERROR')
export const createNotFoundError = (resource: string) => new AppError(`${resource} not found`, 404, 'NOT_FOUND')
export const createUnauthorizedError = (message: string = 'Unauthorized') => new AppError(message, 401, 'UNAUTHORIZED')
export const createForbiddenError = (message: string = 'Forbidden') => new AppError(message, 403, 'FORBIDDEN')
export const createConflictError = (message: string) => new AppError(message, 409, 'CONFLICT')
export const createInternalError = (message: string = 'Internal server error') => new AppError(message, 500, 'INTERNAL_ERROR')
