import { HttpClient } from '../client'
import { ContraceError } from '../errors'
import {
  SearchResult,
  SearchSuggestion,
  SearchFilters,
  PaginatedResponse,
} from '../types'

export class SearchResource {
  constructor(private client: HttpClient) {}

  /**
   * Universal search across contracts, transactions, accounts, and events
   */
  async query(params: {
    q: string
    type?: 'contract' | 'transaction' | 'account' | 'all'
    limit?: number
    offset?: number
  }): Promise<PaginatedResponse<SearchResult>> {
    if (!params.q || params.q.trim().length === 0) {
      throw ContraceError.fromValidationError('Search query is required')
    }

    if (params.q.length < 2) {
      throw ContraceError.fromValidationError('Search query must be at least 2 characters long')
    }

    try {
      return await this.client.getWithQuery<PaginatedResponse<SearchResult>>(
        '/api/v1/search',
        {
          q: params.q.trim(),
          type: params.type || 'all',
          limit: params.limit || 20,
          offset: params.offset || 0,
        }
      )
    } catch (error) {
      throw this.handleApiError(error, `Failed to search for "${params.q}"`)
    }
  }

  /**
   * Search contracts specifically
   */
  async contracts(params: {
    q: string
    limit?: number
    offset?: number
  }): Promise<PaginatedResponse<SearchResult>> {
    if (!params.q || params.q.trim().length === 0) {
      throw ContraceError.fromValidationError('Search query is required')
    }

    try {
      return await this.client.getWithQuery<PaginatedResponse<SearchResult>>(
        '/api/v1/search/contracts',
        {
          q: params.q.trim(),
          limit: params.limit || 20,
          offset: params.offset || 0,
        }
      )
    } catch (error) {
      throw this.handleApiError(error, `Failed to search contracts for "${params.q}"`)
    }
  }

  /**
   * Search transactions specifically
   */
  async transactions(params: {
    q: string
    limit?: number
    offset?: number
  }): Promise<PaginatedResponse<SearchResult>> {
    if (!params.q || params.q.trim().length === 0) {
      throw ContraceError.fromValidationError('Search query is required')
    }

    try {
      return await this.client.getWithQuery<PaginatedResponse<SearchResult>>(
        '/api/v1/search/transactions',
        {
          q: params.q.trim(),
          limit: params.limit || 20,
          offset: params.offset || 0,
        }
      )
    } catch (error) {
      throw this.handleApiError(error, `Failed to search transactions for "${params.q}"`)
    }
  }

  /**
   * Search events specifically
   */
  async events(params: {
    q: string
    limit?: number
    offset?: number
    eventTypes?: string[]
  }): Promise<PaginatedResponse<SearchResult>> {
    if (!params.q || params.q.trim().length === 0) {
      throw ContraceError.fromValidationError('Search query is required')
    }

    try {
      return await this.client.getWithQuery<PaginatedResponse<SearchResult>>(
        '/api/v1/search/events',
        {
          q: params.q.trim(),
          limit: params.limit || 20,
          offset: params.offset || 0,
          eventTypes: params.eventTypes,
        }
      )
    } catch (error) {
      throw this.handleApiError(error, `Failed to search events for "${params.q}"`)
    }
  }

  /**
   * Get search suggestions based on partial query
   */
  async suggestions(params: {
    q: string
    limit?: number
  }): Promise<SearchSuggestion[]> {
    if (!params.q || params.q.trim().length === 0) {
      throw ContraceError.fromValidationError('Search query is required')
    }

    if (params.q.length < 1) {
      throw ContraceError.fromValidationError('Search query must be at least 1 character long for suggestions')
    }

    try {
      const response = await this.client.getWithQuery<{ data: SearchSuggestion[] }>(
        '/api/v1/search/suggestions',
        {
          q: params.q.trim(),
          limit: params.limit || 10,
        }
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, `Failed to get suggestions for "${params.q}"`)
    }
  }

  /**
   * Advanced search with multiple filters
   */
  async advanced(params: {
    query?: string
    filters: {
      type?: 'contract' | 'transaction' | 'account' | 'event'
      contractId?: string
      accountId?: string
      eventTypes?: string[]
      fromLedger?: number
      toLedger?: number
      fromTimestamp?: string
      toTimestamp?: string
      status?: 'SUCCESS' | 'FAILED'
      active?: boolean
    }
    sort?: {
      field: 'relevance' | 'timestamp' | 'ledger'
      direction: 'ASC' | 'DESC'
    }
    limit?: number
    offset?: number
  }): Promise<PaginatedResponse<SearchResult>> {
    // Validate required parameters
    if (!params.query && !Object.values(params.filters).some(value => value !== undefined)) {
      throw ContraceError.fromValidationError('Either query or at least one filter is required')
    }

    // Validate ledger range
    if (params.filters.fromLedger && params.filters.toLedger) {
      if (params.filters.fromLedger > params.filters.toLedger) {
        throw ContraceError.fromValidationError('fromLedger must be less than or equal to toLedger')
      }
    }

    // Validate timestamp range
    if (params.filters.fromTimestamp && params.filters.toTimestamp) {
      const from = new Date(params.filters.fromTimestamp)
      const to = new Date(params.filters.toTimestamp)
      if (from > to) {
        throw ContraceError.fromValidationError('fromTimestamp must be before toTimestamp')
      }
    }

    try {
      const searchParams = {
        ...(params.query && { q: params.query.trim() }),
        ...params.filters,
        ...(params.sort && {
          sortField: params.sort.field,
          sortDirection: params.sort.direction,
        }),
        limit: params.limit || 20,
        offset: params.offset || 0,
      }

      return await this.client.getWithQuery<PaginatedResponse<SearchResult>>(
        '/api/v1/search/advanced',
        searchParams
      )
    } catch (error) {
      throw this.handleApiError(error, 'Failed to perform advanced search')
    }
  }

  /**
   * Search by account activity
   */
  async byAccount(params: {
    account: string
    limit?: number
    offset?: number
    includeTransactions?: boolean
    includeContracts?: boolean
    includeEvents?: boolean
  }): Promise<{
    account: string
    results: SearchResult[]
    summary: {
      transactionCount: number
      contractCount: number
      eventCount: number
      firstActivity: string
      lastActivity: string
    }
  }> {
    if (!params.account) {
      throw ContraceError.fromValidationError('Account is required')
    }

    this.validateAccountId(params.account)

    try {
      const response = await this.client.getWithQuery<{ data: any }>(
        '/api/v1/search/account',
        {
          account: params.account,
          limit: params.limit || 20,
          offset: params.offset || 0,
          includeTransactions: params.includeTransactions !== false,
          includeContracts: params.includeContracts !== false,
          includeEvents: params.includeEvents !== false,
        }
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, `Failed to search by account ${params.account}`)
    }
  }

  /**
   * Search by contract activity
   */
  async byContract(params: {
    contractId: string
    limit?: number
    offset?: number
    includeTransactions?: boolean
    includeEvents?: boolean
  }): Promise<{
    contractId: string
    results: SearchResult[]
    summary: {
      transactionCount: number
      eventCount: number
      firstActivity: string
      lastActivity: string
    }
  }> {
    if (!params.contractId) {
      throw ContraceError.fromValidationError('Contract ID is required')
    }

    this.validateContractId(params.contractId)

    try {
      const response = await this.client.getWithQuery<{ data: any }>(
        '/api/v1/search/contract',
        {
          contractId: params.contractId,
          limit: params.limit || 20,
          offset: params.offset || 0,
          includeTransactions: params.includeTransactions !== false,
          includeEvents: params.includeEvents !== false,
        }
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, `Failed to search by contract ${params.contractId}`)
    }
  }

  /**
   * Get search analytics and popular searches
   */
  async analytics(params?: {
    timeRange?: '1h' | '24h' | '7d' | '30d'
    limit?: number
  }): Promise<{
    popularQueries: Array<{
      query: string
      count: number
      type: string
    }>
    searchTrends: Array<{
      date: string
      totalSearches: number
      uniqueQueries: number
      averageResults: number
    }>
    typeDistribution: Array<{
      type: string
      count: number
      percentage: number
    }>
  }> {
    try {
      const response = await this.client.getWithQuery<{ data: any }>(
        '/api/v1/search/analytics',
        params || {}
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch search analytics')
    }
  }

  /**
   * Validate and format search query
   */
  validateQuery(query: string): {
    isValid: boolean
    normalized?: string
    suggestions?: string[]
    errors?: string[]
  } {
    const errors: string[] = []
    const suggestions: string[] = []

    if (!query) {
      errors.push('Query cannot be empty')
      return { isValid: false, errors }
    }

    const trimmed = query.trim()
    
    if (trimmed.length < 2) {
      errors.push('Query must be at least 2 characters long')
      suggestions.push('Try a longer search term')
    }

    if (trimmed.length > 100) {
      errors.push('Query is too long (max 100 characters)')
      suggestions.push('Try a shorter, more specific search term')
    }

    // Check for common patterns
    if (/^[0-9a-f]{56}$/i.test(trimmed)) {
      // Looks like a contract ID
      suggestions.push('This appears to be a contract ID. Try searching contracts specifically.')
    } else if (/^[0-9a-f]{64}$/i.test(trimmed)) {
      // Looks like a transaction hash
      suggestions.push('This appears to be a transaction hash. Try searching transactions specifically.')
    } else if (/^G[A-Z0-9]{55}$/.test(trimmed)) {
      // Looks like a Stellar account
      suggestions.push('This appears to be a Stellar account. Try searching by account.')
    }

    return {
      isValid: errors.length === 0,
      normalized: trimmed,
      suggestions: suggestions.length > 0 ? suggestions : undefined,
      errors: errors.length > 0 ? errors : undefined,
    }
  }

  /**
   * Validate contract ID format
   */
  private validateContractId(contractId: string): void {
    if (!contractId) {
      throw ContraceError.fromValidationError('Contract ID cannot be empty')
    }

    // Stellar contract IDs are 56-character hex strings
    if (!/^[0-9a-f]{56}$/i.test(contractId)) {
      throw ContraceError.fromValidationError(
        'Invalid contract ID format. Expected 56-character hex string.'
      )
    }
  }

  /**
   * Validate account ID format
   */
  private validateAccountId(account: string): void {
    if (!account) {
      throw ContraceError.fromValidationError('Account ID cannot be empty')
    }

    // Basic Stellar account validation (G... format, 56 characters)
    if (!/^G[A-Z0-9]{55}$/.test(account)) {
      throw ContraceError.fromValidationError(
        'Invalid account ID format. Expected Stellar public key format (G...).'
      )
    }
  }

  /**
   * Handle API errors with context
   */
  private handleApiError(error: unknown, context: string): ContraceError {
    if (error instanceof ContraceError) {
      return error
    }

    if (error instanceof Error) {
      return ContraceError.fromNetworkError(error)
    }

    return ContraceError.internalServerError(`${context}: Unknown error occurred`)
  }
}
