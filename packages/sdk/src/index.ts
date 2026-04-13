// Main SDK exports
export { ContraceClient } from './ContraceClient'

// Resource exports
export { ContractsResource } from './resources/contracts'
export { TransactionsResource } from './resources/transactions'
export { EventsResource } from './resources/events'
export { NetworkResource } from './resources/network'
export { SearchResource } from './resources/search'

// Type exports
export * from './types'

// Error exports
export { ContraceError, ERROR_CODES } from './errors'

// Utility exports
export { HttpClient } from './client'

// Re-export for convenience
export type {
  ContraceClientConfig,
  ContraceClientOptions,
  Contract,
  ContractDetail,
  ContractState,
  Transaction,
  TransactionDetail,
  Event,
  NetworkStats,
  SearchResult,
  PaginatedResponse,
  ApiResponse,
  ErrorResponse,
} from './types'

// Default export
export { ContraceClient as default } from './ContraceClient'
