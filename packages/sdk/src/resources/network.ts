import { HttpClient } from '../client'
import { ContraceError } from '../errors'
import {
  NetworkStats,
  NetworkHealth,
  NetworkActivity,
  NetworkMetrics,
} from '../types'

export class NetworkResource {
  constructor(private client: HttpClient) {}

  /**
   * Get comprehensive network statistics
   */
  async stats(): Promise<NetworkStats> {
    try {
      const response = await this.client.get<{ data: NetworkStats }>('/api/v1/network/stats')
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch network statistics')
    }
  }

  /**
   * Get network health status
   */
  async health(): Promise<NetworkHealth> {
    try {
      const response = await this.client.get<{ data: NetworkHealth }>('/api/v1/network/health')
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch network health')
    }
  }

  /**
   * Get recent network activity
   */
  async activity(params?: {
    limit?: number
    type?: 'contract' | 'event' | 'transaction' | 'all'
  }): Promise<NetworkActivity[]> {
    try {
      const response = await this.client.getWithQuery<{ data: NetworkActivity[] }>(
        '/api/v1/network/activity',
        params || {}
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch network activity')
    }
  }

  /**
   * Get top entities (contracts, accounts, events)
   */
  async top(params?: {
    type?: 'contracts' | 'accounts' | 'events'
    limit?: number
    timeRange?: '1h' | '24h' | '7d' | '30d'
  }): Promise<{
    contracts?: Array<{
      contractId: string
      eventCount: number
      transactionCount: number
      lastActivity: string
    }>
    accounts?: Array<{
      account: string
      transactionCount: number
      totalFees: number
      lastActivity: string
    }>
    events?: Array<{
      eventType: string
      count: number
      lastSeen: string
    }>
  }> {
    try {
      const response = await this.client.getWithQuery<{ data: any }>(
        '/api/v1/network/top',
        params || {}
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch top entities')
    }
  }

  /**
   * Get network activity timeline
   */
  async timeline(params?: {
    timeRange?: '1h' | '24h' | '7d' | '30d'
    granularity?: 'minute' | 'hour' | 'day'
    limit?: number
  }): Promise<Array<{
    timestamp: string
    contracts: number
    events: number
    transactions: number
    uniqueAccounts: number
  }>> {
    try {
      const response = await this.client.getWithQuery<{ data: any }>(
        '/api/v1/network/timeline',
        params || {}
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch network timeline')
    }
  }

  /**
   * Get detailed network metrics
   */
  async metrics(params?: {
    timeRange?: '1h' | '24h' | '7d' | '30d'
    includeDetailed?: boolean
  }): Promise<NetworkMetrics> {
    try {
      const response = await this.client.getWithQuery<{ data: NetworkMetrics }>(
        '/api/v1/network/metrics',
        params || {}
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch network metrics')
    }
  }

  /**
   * Get network performance indicators
   */
  async performance(params?: {
    timeRange?: '1h' | '24h' | '7d' | '30d'
  }): Promise<{
    throughput: {
      avgTransactionsPerSecond: number
      avgEventsPerSecond: number
      peakTransactionsPerSecond: number
      peakEventsPerSecond: number
    }
    latency: {
      avgBlockTime: number
      avgConfirmationTime: number
    }
    efficiency: {
      successRate: number
      averageFee: number
      gasUtilization?: number
    }
  }> {
    try {
      const response = await this.client.getWithQuery<{ data: any }>(
        '/api/v1/network/performance',
        params || {}
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch network performance')
    }
  }

  /**
   * Get network overview summary
   */
  async overview(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy'
    latestLedger: number
    totalContracts: number
    totalEvents: number
    totalTransactions: number
    activeContracts: number
    recentActivity: {
      contracts24h: number
      events24h: number
      transactions24h: number
    }
    indexerStatus: 'healthy' | 'unhealthy'
    lastUpdated: string
  }> {
    try {
      const response = await this.client.get<{ data: any }>('/api/v1/network/overview')
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch network overview')
    }
  }

  /**
   * Get network capacity and utilization
   */
  async capacity(): Promise<{
    ledgerCapacity: {
      currentLedger: number
      maxTransactionsPerLedger: number
      currentUtilization: number
      averageUtilization: number
    }
    eventCapacity: {
      maxEventsPerLedger: number
      currentAverageEvents: number
      peakEvents: number
    }
    storage: {
      totalIndexedEvents: number
      totalIndexedTransactions: number
      totalIndexedContracts: number
      storageUsed: number
      storageAvailable: number
    }
  }> {
    try {
      const response = await this.client.get<{ data: any }>('/api/v1/network/capacity')
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch network capacity')
    }
  }

  /**
   * Get network trends and analytics
   */
  async trends(params?: {
    timeRange?: '7d' | '30d' | '90d'
    metrics?: ('contracts' | 'events' | 'transactions' | 'accounts')[]
  }): Promise<{
    timeRange: string
    trends: Array<{
      date: string
      contracts: {
        new: number
        total: number
        active: number
      }
      events: {
        count: number
        uniqueTypes: number
      }
      transactions: {
        count: number
        successRate: number
        averageFee: number
      }
      accounts: {
        new: number
        active: number
        total: number
      }
    }>
    insights: Array<{
      type: 'growth' | 'decline' | 'stable'
      metric: string
      description: string
      confidence: number
    }>
  }> {
    try {
      const response = await this.client.getWithQuery<{ data: any }>(
        '/api/v1/network/trends',
        params || {}
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch network trends')
    }
  }

  /**
   * Get network alerts and notifications
   */
  async alerts(params?: {
    severity?: 'low' | 'medium' | 'high' | 'critical'
    active?: boolean
    limit?: number
  }): Promise<Array<{
    id: string
    type: 'performance' | 'capacity' | 'error' | 'maintenance'
    severity: 'low' | 'medium' | 'high' | 'critical'
    title: string
    message: string
    timestamp: string
    active: boolean
    resolvedAt?: string
    metadata?: any
  }>> {
    try {
      const response = await this.client.getWithQuery<{ data: any }>(
        '/api/v1/network/alerts',
        params || {}
      )
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch network alerts')
    }
  }

  /**
   * Get network configuration and settings
   */
  async configuration(): Promise<{
    network: {
      name: string
      type: 'mainnet' | 'testnet' | 'futurenet'
      passphrase: string
    }
    indexing: {
      status: 'active' | 'paused' | 'stopped'
      currentLedger: number
      targetLedger: number
      lag: number
    }
    api: {
      version: string
      rateLimits: {
        requestsPerMinute: number
        requestsPerHour: number
      }
      features: string[]
    }
    retention: {
      events: number
      transactions: number
      contracts: number
      unit: 'days' | 'months' | 'years'
    }
  }> {
    try {
      const response = await this.client.get<{ data: any }>('/api/v1/network/configuration')
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch network configuration')
    }
  }

  /**
   * Test network connectivity and API availability
   */
  async ping(): Promise<{
    status: 'ok' | 'error'
    timestamp: string
    latency: number
    version: string
    uptime: number
  }> {
    const startTime = Date.now()
    
    try {
      const response = await this.client.get<{ status: string; timestamp: string; version: string; uptime: number }>('/api/v1/network/ping')
      const latency = Date.now() - startTime
      
      return {
        status: 'ok',
        timestamp: response.timestamp,
        latency,
        version: response.version,
        uptime: response.uptime,
      }
    } catch (error) {
      return {
        status: 'error',
        timestamp: new Date().toISOString(),
        latency: Date.now() - startTime,
        version: 'unknown',
        uptime: 0,
      }
    }
  }

  /**
   * Get network status summary for monitoring dashboards
   */
  async status(): Promise<{
    overall: 'healthy' | 'degraded' | 'unhealthy'
    components: {
      api: 'healthy' | 'degraded' | 'unhealthy'
      database: 'healthy' | 'degraded' | 'unhealthy'
      indexer: 'healthy' | 'degraded' | 'unhealthy'
      network: 'healthy' | 'degraded' | 'unhealthy'
    }
    metrics: {
      responseTime: number
      errorRate: number
      throughput: number
    }
    lastUpdated: string
  }> {
    try {
      const response = await this.client.get<{ data: any }>('/api/v1/network/status')
      return response.data
    } catch (error) {
      throw this.handleApiError(error, 'Failed to fetch network status')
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
