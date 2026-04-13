import { HttpClient } from '../client'
import { ContraceError } from '../errors'
import {
  Event,
  EventStatistics,
  PaginatedResponse,
  EventFilterParams,
  LedgerRangeParams,
} from '../types'

export class EventsResource {
  constructor(private client: HttpClient) {}

  /**
   * Get global event feed with optional filtering
   */
  async list(params?: EventFilterParams): Promise<PaginatedResponse<Event>> {
    try {
      return await this.client.getWithQuery<PaginatedResponse<Event>>('/api/v1/events', params || {})
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch events')
    }
  }

  /**
   * Get latest events
   */
  async latest(params?: { limit?: number; page?: number }): Promise<PaginatedResponse<Event>> {
    try {
      return await this.client.getWithQuery<PaginatedResponse<Event>>(
        '/api/v1/events/latest',
        params || {}
      )
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch latest events')
    }
  }

  /**
   * Get events from a specific ledger
   */
  async byLedger(
    ledger: number,
    params?: { page?: number; limit?: number }
  ): Promise<PaginatedResponse<Event>> {
    if (!ledger || ledger <= 0) {
      throw ContraceError.fromValidationError('Valid ledger number is required')
    }

    try {
      return await this.client.getWithQuery<PaginatedResponse<Event>>(
        `/api/v1/events/ledger/${ledger}`,
        params || {}
      )
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch events for ledger ${ledger}`)
    }
  }

  /**
   * Get events for a specific contract
   */
  async byContract(
    contractId: string,
    params?: { page?: number; limit?: number; eventTypes?: string[] }
  ): Promise<PaginatedResponse<Event>> {
    if (!contractId) {
      throw ContraceError.fromValidationError('Contract ID is required')
    }

    this.validateContractId(contractId)

    try {
      return await this.client.getWithQuery<PaginatedResponse<Event>>(
        `/api/v1/events/contract/${contractId}`,
        params || {}
      )
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch events for contract ${contractId}`)
    }
  }

  /**
   * Get available event types
   */
  async types(): Promise<string[]> {
    try {
      const response = await this.client.get<{ data: string[] }>('/api/v1/events/types')
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch event types')
    }
  }

  /**
   * Get event statistics
   */
  async statistics(params?: {
    timeRange?: '1h' | '24h' | '7d' | '30d'
    fromLedger?: number
    toLedger?: number
  }): Promise<EventStatistics> {
    try {
      const response = await this.client.getWithQuery<{ data: EventStatistics }>(
        '/api/v1/events/statistics',
        params || {}
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch event statistics')
    }
  }

  /**
   * Search events by content
   */
  async search(params: {
    query: string
    limit?: number
    offset?: number
    eventTypes?: string[]
  }): Promise<PaginatedResponse<Event>> {
    if (!params.query) {
      throw ContraceError.fromValidationError('Search query is required')
    }

    try {
      return await this.client.getWithQuery<PaginatedResponse<Event>>(
        '/api/v1/events/search',
        params
      )
    } catch (error) {
      throw this.handleApiError(error, 'Failed to search events')
    }
  }

  /**
   * Get event timeline for a specific contract
   */
  async contractTimeline(
    contractId: string,
    params?: { limit?: number; offset?: number }
  ): Promise<Event[]> {
    if (!contractId) {
      throw ContraceError.fromValidationError('Contract ID is required')
    }

    this.validateContractId(contractId)

    try {
      const response = await this.client.getWithQuery<{ data: Event[] }>(
        `/api/v1/events/contract/${contractId}/timeline`,
        params || {}
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch event timeline for contract ${contractId}`)
    }
  }

  /**
   * Get events in a ledger range
   */
  async byLedgerRange(params: {
    fromLedger: number
    toLedger: number
    page?: number
    limit?: number
  }): Promise<PaginatedResponse<Event>> {
    if (!params.fromLedger || !params.toLedger) {
      throw ContraceError.fromValidationError('Both fromLedger and toLedger are required')
    }

    if (params.fromLedger > params.toLedger) {
      throw ContraceError.fromValidationError('fromLedger must be less than or equal to toLedger')
    }

    try {
      return await this.client.getWithQuery<PaginatedResponse<Event>>(
        '/api/v1/events',
        {
          fromLedger: params.fromLedger,
          toLedger: params.toLedger,
          page: params.page,
          limit: params.limit,
        }
      )
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch events by ledger range')
    }
  }

  /**
   * Get events by type
   */
  async byType(
    eventType: string,
    params?: { page?: number; limit?: number; contractId?: string }
  ): Promise<PaginatedResponse<Event>> {
    if (!eventType) {
      throw ContraceError.fromValidationError('Event type is required')
    }

    try {
      return await this.client.getWithQuery<PaginatedResponse<Event>>(
        '/api/v1/events',
        {
          eventTypes: [eventType],
          contractId: params?.contractId,
          page: params?.page || 1,
          limit: params?.limit || 20,
        }
      )
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch events of type ${eventType}`)
    }
  }

  /**
   * Get events by transaction hash
   */
  async byTransaction(
    transactionHash: string,
    params?: { page?: number; limit?: number }
  ): Promise<PaginatedResponse<Event>> {
    if (!transactionHash) {
      throw ContraceError.fromValidationError('Transaction hash is required')
    }

    this.validateTransactionHash(transactionHash)

    try {
      return await this.client.getWithQuery<PaginatedResponse<Event>>(
        '/api/v1/events',
        {
          transactionHash,
          page: params?.page || 1,
          limit: params?.limit || 20,
        }
      )
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch events for transaction ${transactionHash}`)
    }
  }

  /**
   * Get real-time event stream (WebSocket or long polling)
   */
  async stream(params?: {
    contractId?: string
    eventTypes?: string[]
    fromLedger?: number
  }): Promise<{
    events: Event[]
    lastLedger: number
    hasMore: boolean
  }> {
    try {
      const response = await this.client.get<{ data: any }>(
        '/api/v1/events/stream',
        params || {}
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch event stream')
    }
  }

  /**
   * Get event analytics and trends
   */
  async analytics(params?: {
    timeRange?: '1h' | '24h' | '7d' | '30d'
    granularity?: 'minute' | 'hour' | 'day'
    eventTypes?: string[]
  }): Promise<{
    timeRange: string
    granularity: string
    data: Array<{
      timestamp: string
      totalEvents: number
      eventTypes: Record<string, number>
      uniqueContracts: number
    }>
  }> {
    try {
      const response = await this.client.get<{ data: any }>(
        '/api/v1/events/analytics',
        params || {}
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch event analytics')
    }
  }

  /**
   * Get top event emitters (contracts)
   */
  async topEmitters(params?: {
    timeRange?: '1h' | '24h' | '7d' | '30d'
    limit?: number
    eventTypes?: string[]
  }): Promise<Array<{
    contractId: string
    eventCount: number
    uniqueEventTypes: number
    lastActivity: string
  }>> {
    try {
      const response = await this.client.get<{ data: any }>(
        '/api/v1/events/top-emitters',
        params || {}
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch top event emitters')
    }
  }

  /**
   * Get event distribution by type
   */
  async distribution(params?: {
    timeRange?: '1h' | '24h' | '7d' | '30d'
    contractId?: string
  }): Promise<Array<{
    eventType: string
    count: number
    percentage: number
    trend?: 'up' | 'down' | 'stable'
  }>> {
    try {
      const response = await this.client.get<{ data: any }>(
        '/api/v1/events/distribution',
        params || {}
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch event distribution')
    }
  }

  /**
   * Batch get events by IDs
   */
  async batchGet(eventIds: string[]): Promise<Event[]> {
    if (!eventIds || eventIds.length === 0) {
      throw ContraceError.fromValidationError('Event IDs array cannot be empty')
    }

    if (eventIds.length > 100) {
      throw ContraceError.fromValidationError('Cannot batch fetch more than 100 events at once')
    }

    try {
      const response = await this.client.post<{ data: Event[] }>(
        '/api/v1/events/batch',
        { eventIds }
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to batch fetch events')
    }
  }

  /**
   * Get event details with decoded data
   */
  async details(eventId: string): Promise<{
    event: Event
    decodedData?: any
    relatedContract?: any
    relatedTransaction?: any
  }> {
    if (!eventId) {
      throw ContraceError.fromValidationError('Event ID is required')
    }

    try {
      const response = await this.client.get<{ data: any }>(`/api/v1/events/${eventId}/details`)
      return response.data
    } catch (error) {
      throw this.handleApiError(error, `Failed to fetch event details for ${eventId}`)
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
