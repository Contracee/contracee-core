import { ContraceErrorData } from './types'

export class ContraceError extends Error {
  public readonly code: string
  public readonly statusCode: number
  public readonly details?: any

  constructor(message: string, code: string = 'UNKNOWN_ERROR', statusCode: number = 500, details?: any) {
    super(message)
    this.name = 'ContraceError'
    this.code = code
    this.statusCode = statusCode
    this.details = details

    // Maintains proper stack trace for where our error was thrown (only available on V8)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, ContraceError)
    }
  }

  toJSON(): ContraceErrorData {
    return {
      message: this.message,
      code: this.code,
      statusCode: this.statusCode,
      details: this.details,
    }
  }

  static fromResponse(response: Response, data?: any): ContraceError {
    const statusCode = response.status
    const message = data?.error || `HTTP ${statusCode}: ${response.statusText}`
    const code = data?.code || `HTTP_${statusCode}`
    
    return new ContraceError(message, code, statusCode, data)
  }

  static fromNetworkError(error: Error): ContraceError {
    if (error instanceof ContraceError) {
      return error
    }

    const message = error.message || 'Network error occurred'
    const code = 'NETWORK_ERROR'
    const statusCode = 0

    return new ContraceError(message, code, statusCode, {
      originalError: error.name,
      originalMessage: error.message,
    })
  }

  static fromTimeoutError(timeout: number): ContraceError {
    return new ContraceError(
      `Request timed out after ${timeout}ms`,
      'TIMEOUT_ERROR',
      408,
      { timeout }
    )
  }

  static fromParseError(error: Error, response?: Response): ContraceError {
    return new ContraceError(
      `Failed to parse response: ${error.message}`,
      'PARSE_ERROR',
      response?.status || 500,
      {
        originalError: error.name,
        originalMessage: error.message,
        responseText: response?.statusText,
      }
    )
  }

  static fromValidationError(message: string, details?: any): ContraceError {
    return new ContraceError(
      message,
      'VALIDATION_ERROR',
      400,
      details
    )
  }

  static fromNotFoundError(resource: string, identifier?: string): ContraceError {
    const message = identifier 
      ? `${resource} with identifier '${identifier}' not found`
      : `${resource} not found`
    
    return new ContraceError(
      message,
      'NOT_FOUND',
      404,
      { resource, identifier }
    )
  }

  static fromUnauthorizedError(message: string = 'Unauthorized access'): ContraceError {
    return new ContraceError(
      message,
      'UNAUTHORIZED',
      401
    )
  }

  static fromForbiddenError(message: string = 'Access forbidden'): ContraceError {
    return new ContraceError(
      message,
      'FORBIDDEN',
      403
    )
  }

  static fromRateLimitError(message: string = 'Rate limit exceeded'): ContraceError {
    return new ContraceError(
      message,
      'RATE_LIMIT_EXCEEDED',
      429
    )
  }

  static fromServerError(message: string, statusCode: number = 500): ContraceError {
    return new ContraceError(
      message,
      'SERVER_ERROR',
      statusCode
    )
  }

  // Common error factory methods
  static badRequest(message: string, details?: any): ContraceError {
    return new ContraceError(message, 'BAD_REQUEST', 400, details)
  }

  static internalServerError(message: string = 'Internal server error', details?: any): ContraceError {
    return new ContraceError(message, 'INTERNAL_SERVER_ERROR', 500, details)
  }

  static serviceUnavailable(message: string = 'Service temporarily unavailable'): ContraceError {
    return new ContraceError(message, 'SERVICE_UNAVAILABLE', 503)
  }

  // Check if error is a specific type
  isNetworkError(): boolean {
    return this.code === 'NETWORK_ERROR'
  }

  isTimeoutError(): boolean {
    return this.code === 'TIMEOUT_ERROR'
  }

  isValidationError(): boolean {
    return this.code === 'VALIDATION_ERROR'
  }

  isNotFoundError(): boolean {
    return this.code === 'NOT_FOUND'
  }

  isUnauthorizedError(): boolean {
    return this.code === 'UNAUTHORIZED'
  }

  isForbiddenError(): boolean {
    return this.code === 'FORBIDDEN'
  }

  isRateLimitError(): boolean {
    return this.code === 'RATE_LIMIT_EXCEEDED'
  }

  isServerError(): boolean {
    return this.statusCode >= 500
  }

  isClientError(): boolean {
    return this.statusCode >= 400 && this.statusCode < 500
  }

  // Get user-friendly error message
  getUserMessage(): string {
    switch (this.code) {
      case 'NETWORK_ERROR':
        return 'Network connection failed. Please check your internet connection and try again.'
      case 'TIMEOUT_ERROR':
        return 'Request took too long to complete. Please try again.'
      case 'VALIDATION_ERROR':
        return 'Invalid request parameters. Please check your input and try again.'
      case 'NOT_FOUND':
        return 'The requested resource was not found.'
      case 'UNAUTHORIZED':
        return 'Authentication required. Please check your API credentials.'
      case 'FORBIDDEN':
        return 'You do not have permission to access this resource.'
      case 'RATE_LIMIT_EXCEEDED':
        return 'Too many requests. Please wait a moment and try again.'
      case 'SERVER_ERROR':
      case 'INTERNAL_SERVER_ERROR':
        return 'Server error occurred. Please try again later.'
      case 'SERVICE_UNAVAILABLE':
        return 'Service is temporarily unavailable. Please try again later.'
      default:
        return this.message || 'An unexpected error occurred.'
    }
  }

  // Retry logic helper
  shouldRetry(): boolean {
    // Don't retry client errors (4xx) except for rate limiting
    if (this.isClientError() && !this.isRateLimitError()) {
      return false
    }

    // Retry network errors, timeouts, and server errors
    return this.isNetworkError() || this.isTimeoutError() || this.isServerError()
  }

  // Get retry delay in milliseconds (exponential backoff)
  getRetryDelay(attemptNumber: number, baseDelay: number = 1000): number {
    return baseDelay * Math.pow(2, attemptNumber - 1)
  }
}

// Error code constants for easy reference
export const ERROR_CODES = {
  NETWORK_ERROR: 'NETWORK_ERROR',
  TIMEOUT_ERROR: 'TIMEOUT_ERROR',
  PARSE_ERROR: 'PARSE_ERROR',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  BAD_REQUEST: 'BAD_REQUEST',
  INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  UNKNOWN_ERROR: 'UNKNOWN_ERROR',
} as const

export type ErrorCode = typeof ERROR_CODES[keyof typeof ERROR_CODES]
