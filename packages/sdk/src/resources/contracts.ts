import { HttpClient } from '../client'
import { ContraceError } from '../errors'
import {
  Contract,
  ContractDetail,
  ContractState,
  ContractStatistics,
  ContractActivity,
  PaginatedResponse,
  ContractFilterParams,
  EventFilterParams,
  TransactionFilterParams,
} from '../types'

export class ContractsResource {
  constructor(private client: HttpClient) {}

  /**
   * List all contracts with optional filtering and pagination
   */
  async list(params?: ContractFilterParams): Promise<PaginatedResponse<Contract>> {
    try {
      return await this.client.getWithQuery<PaginatedResponse<Contract>>('/api/v1/contracts', params || {})
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch contracts')
    }
  }

  /**
   * Get a specific contract by ID
   */
  async get(contractId: string): Promise<ContractDetail> {
    if (!contractId) {
      throw ContraceError.fromValidationError('Contract ID is required')
    }

    try {
      const response = await this.client.get<{ data: ContractDetail }>(`/api/v1/contracts/${contractId}`)
      return response.data
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch contract ${contractId}`)
    }
  }

  /**
   * Get events for a specific contract
   */
  async events(
    contractId: string,
    params?: EventFilterParams
  ): Promise<PaginatedResponse<any>> {
    if (!contractId) {
      throw ContraceError.fromValidationError('Contract ID is required')
    }

    try {
      return await this.client.getWithQuery<PaginatedResponse<any>>(
        `/api/v1/contracts/${contractId}/events`,
        params || {}
      )
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch events for contract ${contractId}`)
    }
  }

  /**
   * Get transactions for a specific contract
   */
  async transactions(
    contractId: string,
    params?: TransactionFilterParams
  ): Promise<PaginatedResponse<any>> {
    if (!contractId) {
      throw ContraceError.fromValidationError('Contract ID is required')
    }

    try {
      return await this.client.getWithQuery<PaginatedResponse<any>>(
        `/api/v1/contracts/${contractId}/transactions`,
        params || {}
      )
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch transactions for contract ${contractId}`)
    }
  }

  /**
   * Get the current state of a specific contract
   */
  async state(contractId: string): Promise<ContractState[]> {
    if (!contractId) {
      throw ContraceError.fromValidationError('Contract ID is required')
    }

    try {
      const response = await this.client.get<{ data: ContractState[] | ContractState }>(
        `/api/v1/contracts/${contractId}/state`
      )
      
      // Handle both array and single object responses
      return Array.isArray(response.data) ? response.data : [response.data]
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch state for contract ${contractId}`)
    }
  }

  /**
   * Get statistics for a specific contract
   */
  async statistics(contractId: string): Promise<ContractStatistics> {
    if (!contractId) {
      throw ContraceError.fromValidationError('Contract ID is required')
    }

    try {
      const response = await this.client.get<{ data: ContractStatistics }>(
        `/api/v1/contracts/${contractId}/statistics`
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch statistics for contract ${contractId}`)
    }
  }

  /**
   * Get activity timeline for a specific contract
   */
  async activity(
    contractId: string,
    params?: { limit?: number; offset?: number }
  ): Promise<ContractActivity[]> {
    if (!contractId) {
      throw ContraceError.fromValidationError('Contract ID is required')
    }

    try {
      const response = await this.client.getWithQuery<{ data: ContractActivity[] }>(
        `/api/v1/contracts/${contractId}/activity`,
        params || {}
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch activity for contract ${contractId}`)
    }
  }

  /**
   * Search contracts by various criteria
   */
  async search(params: {
    query: string
    limit?: number
    offset?: number
  }): Promise<PaginatedResponse<Contract>> {
    if (!params.query) {
      throw ContraceError.fromValidationError('Search query is required')
    }

    try {
      return await this.client.getWithQuery<PaginatedResponse<Contract>>(
        '/api/v1/search/contracts',
        params
      )
    } catch (error) {
      throw this.handleApiError(error, 'Failed to search contracts')
    }
  }

  /**
   * Get contracts deployed in a specific ledger range
   */
  async byLedgerRange(params: {
    fromLedger: number
    toLedger: number
    page?: number
    limit?: number
  }): Promise<PaginatedResponse<Contract>> {
    if (!params.fromLedger || !params.toLedger) {
      throw ContraceError.fromValidationError('Both fromLedger and toLedger are required')
    }

    if (params.fromLedger > params.toLedger) {
      throw ContraceError.fromValidationError('fromLedger must be less than or equal to toLedger')
    }

    try {
      return await this.client.getWithQuery<PaginatedResponse<Contract>>(
        '/api/v1/contracts',
        {
          fromLedger: params.fromLedger,
          toLedger: params.toLedger,
          page: params.page,
          limit: params.limit,
        }
      )
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch contracts by ledger range')
    }
  }

  /**
   * Get recently active contracts
   */
  async recentlyActive(params?: {
    hours?: number
    limit?: number
    page?: number
  }): Promise<PaginatedResponse<Contract>> {
    try {
      return await this.client.getWithQuery<PaginatedResponse<Contract>>(
        '/api/v1/contracts',
        {
          active: true,
          orderBy: 'last_ledger',
          orderDirection: 'DESC',
          limit: params?.limit || 20,
          page: params?.page || 1,
        }
      )
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch recently active contracts')
    }
  }

  /**
   * Get contracts by source account (who deployed them)
   */
  async byDeployer(
    deployerAccount: string,
    params?: { page?: number; limit?: number }
  ): Promise<PaginatedResponse<Contract>> {
    if (!deployerAccount) {
      throw ContraceError.fromValidationError('Deployer account is required')
    }

    try {
      return await this.client.getWithQuery<PaginatedResponse<Contract>>(
        '/api/v1/contracts',
        {
          deployerAccount,
          page: params?.page || 1,
          limit: params?.limit || 20,
        }
      )
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch contracts for deployer ${deployerAccount}`)
    }
  }

  /**
   * Get top contracts by various metrics
   */
  async top(params: {
    metric: 'events' | 'transactions' | 'state_entries'
    limit?: number
    timeRange?: '1h' | '24h' | '7d' | '30d'
  }): Promise<Contract[]> {
    if (!params.metric) {
      throw ContraceError.fromValidationError('Metric is required')
    }

    try {
      const response = await this.client.getWithQuery<{ data: Contract[] }>(
        '/api/v1/contracts/top',
        {
          metric: params.metric,
          limit: params.limit || 10,
          timeRange: params.timeRange || '24h',
        }
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch top contracts by ${params.metric}`)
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

  /**
   * Batch get multiple contracts by IDs
   */
  async batchGet(contractIds: string[]): Promise<Contract[]> {
    if (!contractIds || contractIds.length === 0) {
      throw ContraceError.fromValidationError('Contract IDs array cannot be empty')
    }

    if (contractIds.length > 100) {
      throw ContraceError.fromValidationError('Cannot batch fetch more than 100 contracts at once')
    }

    // Validate all contract IDs
    contractIds.forEach(id => this.validateContractId(id))

    try {
      const response = await this.client.post<{ data: Contract[] }>(
        '/api/v1/contracts/batch',
        { contractIds }
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to batch fetch contracts')
    }
  }

  /**
   * Get contract deployment information
   */
  async deploymentInfo(contractId: string): Promise<{
    contractId: string
    deployer: string
    deployLedger: number
    deployTransaction: string
    timestamp: string
    wasmHash?: string
  }> {
    this.validateContractId(contractId)

    try {
      const response = await this.client.get<{ data: any }>(
        `/api/v1/contracts/${contractId}/deployment`
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch deployment info for contract ${contractId}`)
    }
  }

  /**
   * Check if a contract exists
   */
  async exists(contractId: string): Promise<boolean> {
    try {
      await this.get(contractId)
      return true
    } catch (error) {
      if (error instanceof ContraceError && error.isNotFoundError()) {
        return false
      }
      throw error
    }
  }
}
