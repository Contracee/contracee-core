import { ContraceError } from './errors'
import { ContraceClientConfig, ContraceClientOptions } from './types'

export interface HttpClientOptions extends ContraceClientOptions {
  baseUrl: string
  apiKey?: string
}

export class HttpClient {
  private baseUrl: string
  private apiKey?: string
  private timeout: number
  private retries: number
  private defaultHeaders: Record<string, string>

  constructor(options: HttpClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, '') // Remove trailing slash
    this.apiKey = options.apiKey
    this.timeout = options.timeout || 30000 // 30 seconds default
    this.retries = options.retries || 3
    this.defaultHeaders = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'User-Agent': options.userAgent || '@contrace/sdk/0.1.0',
      ...options.headers,
    }

    // Add API key to headers if provided
    if (this.apiKey) {
      this.defaultHeaders['Authorization'] = `Bearer ${this.apiKey}`
    }
  }

  async request<T>(
    endpoint: string,
    options: RequestInit & { retries?: number } = {}
  ): Promise<T> {
    const maxRetries = options.retries ?? this.retries
    let lastError: Error

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await this.makeRequest(endpoint, options)
        return await this.parseResponse<T>(response)
      } catch (error) {
        lastError = error as Error

        // Don't retry if it's a ContraceError that shouldn't be retried
        if (error instanceof ContraceError && !error.shouldRetry()) {
          throw error
        }

        // Don't retry on the last attempt
        if (attempt === maxRetries) {
          throw error
        }

        // Calculate delay for exponential backoff
        const delay = error instanceof ContraceError 
          ? error.getRetryDelay(attempt)
          : 1000 * Math.pow(2, attempt - 1)

        await this.sleep(delay)
      }
    }

    throw lastError!
  }

  private async makeRequest(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<Response> {
    const url = this.buildUrl(endpoint)
    const headers = { ...this.defaultHeaders, ...options.headers }

    // Create AbortController for timeout
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), this.timeout)

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      if (!response.ok) {
        let errorData
        try {
          errorData = await response.json()
        } catch {
          // If we can't parse the error response, use the status text
        }

        throw ContraceError.fromResponse(response, errorData)
      }

      return response
    } catch (error) {
      clearTimeout(timeoutId)

      if (error instanceof ContraceError) {
        throw error
      }

      if (error instanceof Error && error.name === 'AbortError') {
        throw ContraceError.fromTimeoutError(this.timeout)
      }

      if (error instanceof TypeError) {
        // Network errors (DNS, connection, etc.)
        throw ContraceError.fromNetworkError(error)
      }

      throw ContraceError.fromNetworkError(error as Error)
    }
  }

  private async parseResponse<T>(response: Response): Promise<T> {
    const contentType = response.headers.get('content-type')

    if (!contentType || !contentType.includes('application/json')) {
      const text = await response.text()
      throw new Error(`Expected JSON response, got ${contentType || 'unknown'}: ${text}`)
    }

    try {
      return await response.json()
    } catch (error) {
      throw ContraceError.fromParseError(error as Error, response)
    }
  }

  private buildUrl(endpoint: string): string {
    // Ensure endpoint starts with /
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`
    return `${this.baseUrl}${cleanEndpoint}`
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  // HTTP method helpers
  async get<T>(endpoint: string, options: Omit<RequestInit, 'method' | 'body'> = {}): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'GET' })
  }

  async post<T>(
    endpoint: string,
    data?: any,
    options: Omit<RequestInit, 'method'> = {}
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  async put<T>(
    endpoint: string,
    data?: any,
    options: Omit<RequestInit, 'method'> = {}
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  async patch<T>(
    endpoint: string,
    data?: any,
    options: Omit<RequestInit, 'method'> = {}
  ): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  async delete<T>(endpoint: string, options: Omit<RequestInit, 'method' | 'body'> = {}): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'DELETE' })
  }

  // Utility methods for building query strings
  private buildQueryString(params: Record<string, any>): string {
    const searchParams = new URLSearchParams()
    
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        if (Array.isArray(value)) {
          for (const item of value) {
            searchParams.append(key, String(item))
          }
        } else {
          searchParams.append(key, String(value))
        }
      }
    }

    const queryString = searchParams.toString()
    return queryString ? `?${queryString}` : ''
  }

  async getWithQuery<T>(
    endpoint: string,
    params: Record<string, any>,
    options: Omit<RequestInit, 'method' | 'body'> = {}
  ): Promise<T> {
    const queryString = this.buildQueryString(params)
    const url = `${endpoint}${queryString}`
    return this.get<T>(url, options)
  }

  // Health check method
  async healthCheck(): Promise<{ status: string; timestamp: string }> {
    try {
      const response = await this.get<{ status: string; timestamp: string }>('/health')
      return response
    } catch (error) {
      throw ContraceError.fromNetworkError(error as Error)
    }
  }

  // Get client configuration (useful for debugging)
  getConfig(): Omit<HttpClientOptions, 'apiKey'> {
    return {
      baseUrl: this.baseUrl,
      timeout: this.timeout,
      retries: this.retries,
      headers: this.defaultHeaders,
      userAgent: this.defaultHeaders['User-Agent'],
    }
  }

  // Update configuration
  updateConfig(options: Partial<ContraceClientOptions>): void {
    if (options.timeout !== undefined) {
      this.timeout = options.timeout
    }
    if (options.retries !== undefined) {
      this.retries = options.retries
    }
    if (options.headers) {
      this.defaultHeaders = { ...this.defaultHeaders, ...options.headers }
    }
    if (options.userAgent) {
      this.defaultHeaders['User-Agent'] = options.userAgent
    }
  }

  // Set API key
  setApiKey(apiKey: string): void {
    this.apiKey = apiKey
    if (apiKey) {
      this.defaultHeaders['Authorization'] = `Bearer ${apiKey}`
    } else {
      delete this.defaultHeaders['Authorization']
    }
  }

  // Clear API key
  clearApiKey(): void {
    this.apiKey = undefined
    delete this.defaultHeaders['Authorization']
  }

  // Check if API key is set
  hasApiKey(): boolean {
    return !!this.apiKey
  }
}
