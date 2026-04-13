import { HttpClient } from './client'
import { ContraceError } from './errors'
import { ContraceClientConfig, ContraceClientOptions } from './types'
import { ContractsResource } from './resources/contracts'
import { TransactionsResource } from './resources/transactions'
import { EventsResource } from './resources/events'
import { NetworkResource } from './resources/network'
import { SearchResource } from './resources/search'

export class ContraceClient {
  private httpClient: HttpClient
  public readonly contracts: ContractsResource
  public readonly transactions: TransactionsResource
  public readonly events: EventsResource
  public readonly network: NetworkResource
  public readonly search: SearchResource

  constructor(config: ContraceClientConfig) {
    this.validateConfig(config)
    
    this.httpClient = new HttpClient({
      baseUrl: config.baseUrl,
      apiKey: config.apiKey,
      timeout: config.timeout,
      retries: config.retries,
      userAgent: config.userAgent,
    })

    // Initialize resource modules
    this.contracts = new ContractsResource(this.httpClient)
    this.transactions = new TransactionsResource(this.httpClient)
    this.events = new EventsResource(this.httpClient)
    this.network = new NetworkResource(this.httpClient)
    this.search = new SearchResource(this.httpClient)
  }

  /**
   * Validate client configuration
   */
  private validateConfig(config: ContraceClientConfig): void {
    if (!config.baseUrl) {
      throw ContraceError.fromValidationError('baseUrl is required')
    }

    if (typeof config.baseUrl !== 'string') {
      throw ContraceError.fromValidationError('baseUrl must be a string')
    }

    try {
      new URL(config.baseUrl)
    } catch {
      throw ContraceError.fromValidationError('baseUrl must be a valid URL')
    }

    if (config.timeout !== undefined && (typeof config.timeout !== 'number' || config.timeout <= 0)) {
      throw ContraceError.fromValidationError('timeout must be a positive number')
    }

    if (config.retries !== undefined && (typeof config.retries !== 'number' || config.retries < 0)) {
      throw ContraceError.fromValidationError('retries must be a non-negative number')
    }

    if (config.apiKey !== undefined && typeof config.apiKey !== 'string') {
      throw ContraceError.fromValidationError('apiKey must be a string')
    }
  }

  /**
   * Update client configuration
   */
  updateConfig(options: ContraceClientOptions): void {
    this.httpClient.updateConfig(options)
  }

  /**
   * Set API key
   */
  setApiKey(apiKey: string): void {
    this.httpClient.setApiKey(apiKey)
  }

  /**
   * Clear API key
   */
  clearApiKey(): void {
    this.httpClient.clearApiKey()
  }

  /**
   * Check if API key is set
   */
  hasApiKey(): boolean {
    return this.httpClient.hasApiKey()
  }

  /**
   * Get client configuration (without sensitive data)
   */
  getConfig(): Omit<ContraceClientConfig, 'apiKey'> {
    const config = this.httpClient.getConfig()
    return {
      baseUrl: config.baseUrl,
      timeout: config.timeout,
      retries: config.retries,
      userAgent: config.userAgent,
    }
  }

  /**
   * Test API connectivity
   */
  async testConnection(): Promise<{
    success: boolean
    latency?: number
    error?: string
  }> {
    const startTime = Date.now()
    
    try {
      await this.httpClient.healthCheck()
      return {
        success: true,
        latency: Date.now() - startTime,
      }
    } catch (error) {
      return {
        success: false,
        latency: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  /**
   * Get API version information
   */
  async getVersion(): Promise<{
    version: string
    build?: string
    timestamp?: string
  }> {
    try {
      const response = await this.httpClient.get<{ version: string; build?: string; timestamp?: string }>('/api/version')
      return response
    } catch (error) {
      throw ContraceError.fromNetworkError(error as Error)
    }
  }

  /**
   * Get API rate limit information
   */
  async getRateLimits(): Promise<{
    requestsPerMinute: number
    requestsPerHour: number
    remaining: {
      perMinute: number
      perHour: number
    }
    resetTime: {
      perMinute: string
      perHour: string
    }
  }> {
    try {
      const response = await this.httpClient.get<any>('/api/rate-limits')
      return response
    } catch (error) {
      throw ContraceError.fromNetworkError(error as Error)
    }
  }

  /**
   * Create a new client instance with different configuration
   */
  static create(config: ContraceClientConfig): ContraceClient {
    return new ContraceClient(config)
  }

  /**
   * Create client for mainnet
   */
  static mainnet(options?: Omit<ContraceClientConfig, 'baseUrl'>): ContraceClient {
    return new ContraceClient({
      baseUrl: 'https://api.contrace.io',
      ...options,
    })
  }

  /**
   * Create client for testnet
   */
  static testnet(options?: Omit<ContraceClientConfig, 'baseUrl'>): ContraceClient {
    return new ContraceClient({
      baseUrl: 'https://api.testnet.contrace.io',
      ...options,
    })
  }

  /**
   * Create client for custom environment
   */
  static custom(baseUrl: string, options?: Omit<ContraceClientConfig, 'baseUrl'>): ContraceClient {
    return new ContraceClient({
      baseUrl,
      ...options,
    })
  }

  /**
   * Batch multiple requests
   */
  async batch<T>(requests: Array<() => Promise<T>>): Promise<T[]> {
    if (!requests || requests.length === 0) {
      return []
    }

    if (requests.length > 10) {
      throw ContraceError.fromValidationError('Cannot batch more than 10 requests at once')
    }

    try {
      const promises = requests.map(request => request())
      return await Promise.all(promises)
    } catch (error) {
      throw ContraceError.fromNetworkError(error as Error)
    }
  }

  /**
   * Execute requests concurrently with limited concurrency
   */
  async concurrent<T>(
    requests: Array<() => Promise<T>>,
    concurrency: number = 3
  ): Promise<T[]> {
    if (!requests || requests.length === 0) {
      return []
    }

    if (concurrency < 1) {
      throw ContraceError.fromValidationError('Concurrency must be at least 1')
    }

    const results: T[] = []
    const executing: Promise<void>[] = []

    for (const request of requests) {
      const promise = request().then(result => {
        results.push(result)
      })

      executing.push(promise)

      if (executing.length >= concurrency) {
        await Promise.race(executing)
        executing.splice(executing.findIndex(p => p === promise), 1)
      }
    }

    await Promise.all(executing)
    return results
  }

  /**
   * Get client statistics
   */
  getStats(): {
    baseUrl: string
    hasApiKey: boolean
    timeout: number
    retries: number
    userAgent: string
  } {
    return {
      baseUrl: this.httpClient.getConfig().baseUrl,
      hasApiKey: this.httpClient.hasApiKey(),
      timeout: this.httpClient.getConfig().timeout || 30000,
      retries: this.httpClient.getConfig().retries || 3,
      userAgent: this.httpClient.getConfig().userAgent || '@contrace/sdk/0.1.0',
    }
  }

  /**
   * Close client and cleanup resources
   */
  async close(): Promise<void> {
    // In a real implementation, this might close connections, clear caches, etc.
    // For now, it's mainly for API compatibility and future extensibility
    return Promise.resolve()
  }

  /**
   * Enable debug mode
   */
  enableDebug(): void {
    // Enable debug logging for the HTTP client
    this.updateConfig({
      headers: {
        'X-Debug': 'true',
      },
    })
  }

  /**
   * Disable debug mode
   */
  disableDebug(): void {
    // Remove debug headers
    this.updateConfig({
      headers: {},
    })
  }

  /**
   * Get supported API features
   */
  async getFeatures(): Promise<{
    features: string[]
    version: string
    deprecated: string[]
    experimental: string[]
  }> {
    try {
      const response = await this.httpClient.get<any>('/api/features')
      return response
    } catch (error) {
      // If features endpoint doesn't exist, return default features
      return {
        features: [
          'contracts',
          'transactions', 
          'events',
          'network',
          'search',
          'pagination',
          'filtering',
          'sorting',
        ],
        version: '1.0.0',
        deprecated: [],
        experimental: [],
      }
    }
  }

  /**
   * Validate API key
   */
  async validateApiKey(): Promise<{
    valid: boolean
    permissions: string[]
    rateLimits?: {
      requestsPerMinute: number
      requestsPerHour: number
    }
  }> {
    if (!this.httpClient.hasApiKey()) {
      return {
        valid: false,
        permissions: [],
      }
    }

    try {
      const response = await this.httpClient.get<any>('/api/auth/validate')
      return response
    } catch (error) {
      if (error instanceof ContraceError && error.isUnauthorizedError()) {
        return {
          valid: false,
          permissions: [],
        }
      }
      throw error
    }
  }
}
