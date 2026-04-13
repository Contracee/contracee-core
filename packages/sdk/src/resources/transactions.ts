import { HttpClient } from '../client'
import { ContraceError } from '../errors'
import {
  Transaction,
  TransactionDetail,
  TransactionStatistics,
  PaginatedResponse,
  TransactionFilterParams,
  LedgerRangeParams,
} from '../types'

export class TransactionsResource {
  constructor(private client: HttpClient) {}

  /**
   * Get a specific transaction by hash
   */
  async get(hash: string): Promise<TransactionDetail> {
    if (!hash) {
      throw ContraceError.fromValidationError('Transaction hash is required')
    }

    this.validateTransactionHash(hash)

    try {
      const response = await this.client.get<{ data: TransactionDetail }>(`/api/v1/transactions/${hash}`)
      return response.data
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch transaction ${hash}`)
    }
  }

  /**
   * List transactions with optional filtering and pagination
   */
  async list(params?: TransactionFilterParams): Promise<PaginatedResponse<Transaction>> {
    try {
      return await this.client.getWithQuery<PaginatedResponse<Transaction>>('/api/v1/transactions', params || {})
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch transactions')
    }
  }

  /**
   * Get latest transactions
   */
  async latest(params?: { limit?: number; page?: number }): Promise<PaginatedResponse<Transaction>> {
    try {
      return await this.client.getWithQuery<PaginatedResponse<Transaction>>(
        '/api/v1/transactions/latest',
        params || {}
      )
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch latest transactions')
    }
  }

  /**
   * Get transactions from a specific ledger
   */
  async byLedger(
    ledger: number,
    params?: { page?: number; limit?: number }
  ): Promise<PaginatedResponse<Transaction>> {
    if (!ledger || ledger <= 0) {
      throw ContraceError.fromValidationError('Valid ledger number is required')
    }

    try {
      return await this.client.getWithQuery<PaginatedResponse<Transaction>>(
        `/api/v1/transactions/ledger/${ledger}`,
        params || {}
      )
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch transactions for ledger ${ledger}`)
    }
  }

  /**
   * Get transactions for a specific account
   */
  async byAccount(
    account: string,
    params?: { page?: number; limit?: number; status?: 'SUCCESS' | 'FAILED' }
  ): Promise<PaginatedResponse<Transaction>> {
    if (!account) {
      throw ContraceError.fromValidationError('Account ID is required')
    }

    this.validateAccountId(account)

    try {
      return await this.client.getWithQuery<PaginatedResponse<Transaction>>(
        `/api/v1/transactions/account/${account}`,
        params || {}
      )
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch transactions for account ${account}`)
    }
  }

  /**
   * Get transaction statistics
   */
  async statistics(params?: {
    timeRange?: '1h' | '24h' | '7d' | '30d'
    fromLedger?: number
    toLedger?: number
  }): Promise<TransactionStatistics> {
    try {
      const response = await this.client.getWithQuery<{ data: TransactionStatistics }>(
        '/api/v1/transactions/statistics',
        params || {}
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch transaction statistics')
    }
  }

  /**
   * Get events for a specific transaction
   */
  async events(hash: string): Promise<any[]> {
    if (!hash) {
      throw ContraceError.fromValidationError('Transaction hash is required')
    }

    this.validateTransactionHash(hash)

    try {
      const response = await this.client.get<{ data: any[] }>(`/api/v1/transactions/${hash}/events`)
      return response.data
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch events for transaction ${hash}`)
    }
  }

  /**
   * Get failed transactions
   */
  async failed(params?: { page?: number; limit?: number }): Promise<PaginatedResponse<Transaction>> {
    try {
      return await this.client.getWithQuery<PaginatedResponse<Transaction>>(
        '/api/v1/transactions/failed',
        params || {}
      )
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch failed transactions')
    }
  }

  /**
   * Search transactions by various criteria
   */
  async search(params: {
    query: string
    limit?: number
    offset?: number
  }): Promise<PaginatedResponse<Transaction>> {
    if (!params.query) {
      throw ContraceError.fromValidationError('Search query is required')
    }

    try {
      return await this.client.getWithQuery<PaginatedResponse<Transaction>>(
        '/api/v1/search/transactions',
        params
      )
    } catch (error) {
      throw this.handleApiError(error, 'Failed to search transactions')
    }
  }

  /**
   * Get transactions in a ledger range
   */
  async byLedgerRange(params: {
    fromLedger: number
    toLedger: number
    page?: number
    limit?: number
  }): Promise<PaginatedResponse<Transaction>> {
    if (!params.fromLedger || !params.toLedger) {
      throw ContraceError.fromValidationError('Both fromLedger and toLedger are required')
    }

    if (params.fromLedger > params.toLedger) {
      throw ContraceError.fromValidationError('fromLedger must be less than or equal to toLedger')
    }

    try {
      return await this.client.getWithQuery<PaginatedResponse<Transaction>>(
        '/api/v1/transactions',
        {
          fromLedger: params.fromLedger,
          toLedger: params.toLedger,
          page: params.page,
          limit: params.limit,
        }
      )
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch transactions by ledger range')
    }
  }

  /**
   * Get transactions with specific operation types
   */
  async byOperationType(
    operationType: string,
    params?: { page?: number; limit?: number }
  ): Promise<PaginatedResponse<Transaction>> {
    if (!operationType) {
      throw ContraceError.fromValidationError('Operation type is required')
    }

    try {
      return await this.client.getWithQuery<PaginatedResponse<Transaction>>(
        '/api/v1/transactions',
        {
          operationType,
          page: params?.page || 1,
          limit: params?.limit || 20,
        }
      )
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch transactions with operation type ${operationType}`)
    }
  }

  /**
   * Get high-value transactions (above a certain fee threshold)
   */
  async highValue(params: {
    minFee?: number
    limit?: number
    page?: number
  }): Promise<PaginatedResponse<Transaction>> {
    try {
      return await this.client.getWithQuery<PaginatedResponse<Transaction>>(
        '/api/v1/transactions/high-value',
        {
          minFee: params.minFee || 1000, // Default 1000 stroops (0.0001 XLM)
          limit: params.limit || 20,
          page: params.page || 1,
        }
      )
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch high-value transactions')
    }
  }

  /**
   * Get transactions involving specific contracts
   */
  async byContract(
    contractId: string,
    params?: { page?: number; limit?: number }
  ): Promise<PaginatedResponse<Transaction>> {
    if (!contractId) {
      throw ContraceError.fromValidationError('Contract ID is required')
    }

    try {
      return await this.client.getWithQuery<PaginatedResponse<Transaction>>(
        '/api/v1/transactions',
        {
          contractId,
          page: params?.page || 1,
          limit: params?.limit || 20,
        }
      )
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch transactions for contract ${contractId}`)
    }
  }

  /**
   * Get transaction volume analytics
   */
  async volume(params?: {
    timeRange?: '1h' | '24h' | '7d' | '30d'
    granularity?: 'minute' | 'hour' | 'day'
  }): Promise<{
    timeRange: string
    granularity: string
    data: Array<{
      timestamp: string
      transactionCount: number
      totalFees: number
      averageFee: number
      successRate: number
    }>
  }> {
    try {
      const response = await this.client.get<{ data: any }>(
        '/api/v1/transactions/volume',
        params || {}
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch transaction volume analytics')
    }
  }

  /**
   * Batch get multiple transactions by hashes
   */
  async batchGet(hashes: string[]): Promise<Transaction[]> {
    if (!hashes || hashes.length === 0) {
      throw ContraceError.fromValidationError('Transaction hashes array cannot be empty')
    }

    if (hashes.length > 100) {
      throw ContraceError.fromValidationError('Cannot batch fetch more than 100 transactions at once')
    }

    // Validate all transaction hashes
    hashes.forEach(hash => this.validateTransactionHash(hash))

    try {
      const response = await this.client.post<{ data: Transaction[] }>(
        '/api/v1/transactions/batch',
        { hashes }
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to batch fetch transactions')
    }
  }

  /**
   * Check if a transaction exists
   */
  async exists(hash: string): Promise<boolean> {
    try {
      await this.get(hash)
      return true
    } catch (error) {
      if (error instanceof ContraceError && error.isNotFoundError()) {
        return false
      }
      throw error
    }
  }

  /**
   * Get transaction confirmation status
   */
  async confirmationStatus(hash: string): Promise<{
    hash: string
    ledger: number
    confirmed: boolean
    confirmations: number
    timestamp: string
  }> {
    this.validateTransactionHash(hash)

    try {
      const response = await this.client.get<{ data: any }>(
        `/api/v1/transactions/${hash}/confirmation`
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch confirmation status for transaction ${hash}`)
    }
  }

  /**
   * Validate transaction hash format
   */
  private validateTransactionHash(hash: string): void {
    if (!hash) {
      throw ContraceError.fromValidationError('Transaction hash cannot be empty')
    }

    // Stellar transaction hashes are 64-character hex strings
    if (!/^[0-9a-f]{64}$/i.test(hash)) {
      throw ContraceError.fromValidationError(
        'Invalid transaction hash format. Expected 64-character hex string.'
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
