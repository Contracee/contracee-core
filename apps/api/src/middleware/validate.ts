import { Request, Response, NextFunction } from 'express'
import { createValidationError } from './error-handler'

export interface PaginationQuery {
  page?: string
  limit?: string
  offset?: string
}

export interface LedgerRangeQuery {
  fromLedger?: string
  toLedger?: string
}

export interface EventFilterQuery {
  contractId?: string
  eventTypes?: string
  fromLedger?: string
  toLedger?: string
}

export interface ContractFilterQuery extends PaginationQuery {
  active?: string
  orderBy?: 'first_ledger' | 'last_ledger' | 'total_events' | 'total_transactions'
  orderDirection?: 'ASC' | 'DESC'
}

export interface SearchQuery {
  q: string
  type?: 'contract' | 'transaction' | 'account'
  limit?: string
  offset?: string
}

// Validation functions
export function validatePagination(query: PaginationQuery): { page: number; limit: number; offset: number } {
  const page = parseInt(query.page || '1')
  const limit = Math.min(parseInt(query.limit || '20'), 100) // Max 100 items per page
  const offset = parseInt(query.offset || '0')

  if (isNaN(page) || page < 1) {
    throw createValidationError('Page must be a positive integer')
  }

  if (isNaN(limit) || limit < 1) {
    throw createValidationError('Limit must be a positive integer (max 100)')
  }

  if (isNaN(offset) || offset < 0) {
    throw createValidationError('Offset must be a non-negative integer')
  }

  return { page, limit, offset }
}

export function validateLedgerRange(query: LedgerRangeQuery): { fromLedger?: number; toLedger?: number } {
  const result: { fromLedger?: number; toLedger?: number } = {}

  if (query.fromLedger) {
    const fromLedger = parseInt(query.fromLedger)
    if (isNaN(fromLedger) || fromLedger < 0) {
      throw createValidationError('fromLedger must be a non-negative integer')
    }
    result.fromLedger = fromLedger
  }

  if (query.toLedger) {
    const toLedger = parseInt(query.toLedger)
    if (isNaN(toLedger) || toLedger < 0) {
      throw createValidationError('toLedger must be a non-negative integer')
    }
    result.toLedger = toLedger
  }

  if (result.fromLedger && result.toLedger && result.fromLedger > result.toLedger) {
    throw createValidationError('fromLedger must be less than or equal to toLedger')
  }

  return result
}

export function validateEventFilter(query: EventFilterQuery): {
  contractId?: string
  eventTypes?: string[]
  fromLedger?: number
  toLedger?: number
} {
  const result: {
    contractId?: string
    eventTypes?: string[]
    fromLedger?: number
    toLedger?: number
  } = {}

  // Validate contract ID if provided
  if (query.contractId) {
    if (typeof query.contractId !== 'string' || query.contractId.length === 0) {
      throw createValidationError('contractId must be a non-empty string')
    }
    result.contractId = query.contractId
  }

  // Validate event types if provided
  if (query.eventTypes) {
    const eventTypes = query.eventTypes.split(',').map(type => type.trim()).filter(type => type.length > 0)
    if (eventTypes.length === 0) {
      throw createValidationError('eventTypes must contain at least one valid type')
    }
    result.eventTypes = eventTypes
  }

  // Validate ledger range
  const ledgerRange = validateLedgerRange(query)
  result.fromLedger = ledgerRange.fromLedger
  result.toLedger = ledgerRange.toLedger

  return result
}

export function validateContractFilter(query: ContractFilterQuery): {
  page: number
  limit: number
  offset: number
  active?: boolean
  orderBy?: 'first_ledger' | 'last_ledger' | 'total_events' | 'total_transactions'
  orderDirection?: 'ASC' | 'DESC'
} {
  const pagination = validatePagination(query)
  const result: typeof pagination & {
    active?: boolean
    orderBy?: 'first_ledger' | 'last_ledger' | 'total_events' | 'total_transactions'
    orderDirection?: 'ASC' | 'DESC'
  } = pagination

  // Validate active filter
  if (query.active !== undefined) {
    if (query.active === 'true') {
      result.active = true
    } else if (query.active === 'false') {
      result.active = false
    } else {
      throw createValidationError('active must be either "true" or "false"')
    }
  }

  // Validate orderBy
  if (query.orderBy) {
    const validOrderFields = ['first_ledger', 'last_ledger', 'total_events', 'total_transactions']
    if (!validOrderFields.includes(query.orderBy)) {
      throw createValidationError(`orderBy must be one of: ${validOrderFields.join(', ')}`)
    }
    result.orderBy = query.orderBy as any
  }

  // Validate orderDirection
  if (query.orderDirection) {
    if (query.orderDirection !== 'ASC' && query.orderDirection !== 'DESC') {
      throw createValidationError('orderDirection must be either "ASC" or "DESC"')
    }
    result.orderDirection = query.orderDirection
  }

  return result
}

export function validateSearch(query: SearchQuery): {
  query: string
  type?: 'contract' | 'transaction' | 'account'
  limit: number
  offset: number
} {
  // Validate search query
  if (!query.q || typeof query.q !== 'string' || query.q.trim().length === 0) {
    throw createValidationError('Search query (q) is required and must be a non-empty string')
  }

  const searchQuery = query.q.trim()
  if (searchQuery.length < 2) {
    throw createValidationError('Search query must be at least 2 characters long')
  }

  // Validate search type
  let type: undefined | 'contract' | 'transaction' | 'account'
  if (query.type) {
    const validTypes = ['contract', 'transaction', 'account']
    if (!validTypes.includes(query.type)) {
      throw createValidationError(`type must be one of: ${validTypes.join(', ')}`)
    }
    type = query.type as any
  }

  // Validate pagination
  const pagination = validatePagination(query)

  return {
    query: searchQuery,
    type,
    limit: pagination.limit,
    offset: pagination.offset,
  }
}

export function validateContractId(contractId: string): void {
  if (!contractId || typeof contractId !== 'string') {
    throw createValidationError('Contract ID is required')
  }

  // Stellar contract IDs are 56 characters long (hex string)
  if (contractId.length !== 56) {
    throw createValidationError('Invalid contract ID format')
  }

  // Check if it's a valid hex string
  const hexRegex = /^[0-9a-fA-F]+$/
  if (!hexRegex.test(contractId)) {
    throw createValidationError('Contract ID must be a valid hex string')
  }
}

export function validateTransactionHash(hash: string): void {
  if (!hash || typeof hash !== 'string') {
    throw createValidationError('Transaction hash is required')
  }

  // Stellar transaction hashes are 64 characters long (hex string)
  if (hash.length !== 64) {
    throw createValidationError('Invalid transaction hash format')
  }

  // Check if it's a valid hex string
  const hexRegex = /^[0-9a-fA-F]+$/
  if (!hexRegex.test(hash)) {
    throw createValidationError('Transaction hash must be a valid hex string')
  }
}

export function validateAccountId(accountId: string): void {
  if (!accountId || typeof accountId !== 'string') {
    throw createValidationError('Account ID is required')
  }

  // Stellar account IDs (public keys) are 56 characters long (G + 56 chars base32)
  if (accountId.length !== 56) {
    throw createValidationError('Invalid account ID format')
  }

  // Check if it starts with 'G' and contains valid base32 characters
  const accountRegex = /^G[A-Z2-7]+$/
  if (!accountRegex.test(accountId)) {
    throw createValidationError('Account ID must start with "G" and contain valid base32 characters')
  }
}

// Middleware factory functions
export function validatePaginationMiddleware(req: Request, res: Response, next: NextFunction): void {
  try {
    req.pagination = validatePagination(req.query as PaginationQuery)
    next()
  } catch (error) {
    next(error)
  }
}

export function validateEventFilterMiddleware(req: Request, res: Response, next: NextFunction): void {
  try {
    req.eventFilter = validateEventFilter(req.query as EventFilterQuery)
    next()
  } catch (error) {
    next(error)
  }
}

export function validateContractFilterMiddleware(req: Request, res: Response, next: NextFunction): void {
  try {
    req.contractFilter = validateContractFilter(req.query as ContractFilterQuery)
    next()
  } catch (error) {
    next(error)
  }
}

export function validateSearchMiddleware(req: Request, res: Response, next: NextFunction): void {
  try {
    req.searchQuery = validateSearch(req.query as SearchQuery)
    next()
  } catch (error) {
    next(error)
  }
}

// Extend Express Request interface
declare global {
  namespace Express {
    interface Request {
      pagination?: { page: number; limit: number; offset: number }
      eventFilter?: {
        contractId?: string
        eventTypes?: string[]
        fromLedger?: number
        toLedger?: number
      }
      contractFilter?: {
        page: number
        limit: number
        offset: number
        active?: boolean
        orderBy?: 'first_ledger' | 'last_ledger' | 'total_events' | 'total_transactions'
        orderDirection?: 'ASC' | 'DESC'
      }
      searchQuery?: {
        query: string
        type?: 'contract' | 'transaction' | 'account'
        limit: number
        offset: number
      }
    }
  }
}
