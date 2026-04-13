// Comprehensive types for the Contrace SDK

// ============================================================================
// Base Types
// ============================================================================

export interface ApiResponse<T> {
  data: T
  meta: {
    page?: number
    limit?: number
    total?: number
    hasMore?: boolean
    filters?: Record<string, any>
  }
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  meta: {
    page: number
    limit: number
    total: number
    hasMore: boolean
    filters?: Record<string, any>
  }
}

export interface ErrorResponse {
  error: string
  code: number
}

// ============================================================================
// Contract Types
// ============================================================================

export interface Contract {
  id: number
  contract_id: string
  first_ledger: number
  last_ledger: number | null
  total_events: number
  total_transactions: number
  active: boolean
  created_at: string
  updated_at: string
}

export interface ContractDetail extends Contract {
  latestEvent?: Event
  totalEvents: number
  totalTransactions: number
}

export interface ContractState {
  id: number
  contract_id: string
  key: string
  value: any
  last_updated_ledger: number
  created_at: string
  updated_at: string
}

export interface ContractStatistics {
  totalContracts: number
  activeContracts: number
  totalEvents: number
  totalTransactions: number
  totalStateEntries: number
}

export interface ContractActivity {
  type: 'event' | 'transaction'
  timestamp: string
  data: Event | Transaction
}

// ============================================================================
// Event Types
// ============================================================================

export interface Event {
  id: string
  contract_id: string
  ledger: number
  timestamp: string
  event_type: string
  topics: string[]
  data: any
  transaction_hash: string
}

export interface EventStatistics {
  totalEvents: number
  eventTypes: Array<{
    type: string
    count: number
  }>
  recentEvents: Event[]
}

// ============================================================================
// Transaction Types
// ============================================================================

export interface Transaction {
  hash: string
  ledger: number
  source_account: string
  fee: number
  status: 'SUCCESS' | 'FAILED'
  operations: TransactionOperation[]
  created_at: string
  updated_at: string
}

export interface TransactionDetail extends Transaction {
  events: Event[]
  eventCount: number
}

export interface TransactionOperation {
  type: string
  source_account?: string
  destination_account?: string
  amount?: string
  asset_code?: string
  asset_issuer?: string
  contract_id?: string
  function_name?: string
  args?: any[]
  [key: string]: any
}

export interface TransactionStatistics {
  totalTransactions: number
  successfulTransactions: number
  failedTransactions: number
  averageFee: number
  uniqueAccounts: number
  topAccounts: Array<{
    account: string
    transactionCount: number
  }>
}

// ============================================================================
// Network Types
// ============================================================================

export interface NetworkStats {
  overview: {
    totalContracts: number
    activeContracts: number
    totalEvents: number
    totalTransactions: number
    totalStateEntries: number
    latestLedger: number
    indexerStatus: 'healthy' | 'unhealthy'
    timeRange: string
  }
  contracts: ContractStatistics
  events: EventStatistics
  transactions: TransactionStatistics
  latestActivity: {
    latestTransaction?: Transaction
    latestEvent?: Event
  }
}

export interface NetworkHealth {
  status: 'healthy' | 'unhealthy'
  database: {
    healthy: boolean
    connectionPool: any
  }
  indexing: {
    isActive: boolean
    lastActivity: string | null
    recentEventCount: number
    recentContractCount: number
  }
  latestLedger: number
  timestamp: string
}

export interface NetworkActivity {
  type: 'contract' | 'event' | 'transaction'
  timestamp: string
  data: Contract | Event | Transaction
}

export interface NetworkMetrics {
  basic: {
    totalContracts: number
    activeContracts: number
    totalEvents: number
    totalTransactions: number
    totalStateEntries: number
  }
  performance: {
    averageEventsPerContract: number
    averageTransactionsPerContract: number
    averageFee: number
    successRate: number
  }
  distribution: {
    eventTypes: number
    uniqueAccounts: number
  }
  detailed?: {
    contractStats: ContractStatistics
    eventStats: EventStatistics
    transactionStats: TransactionStatistics
  }
}

// ============================================================================
// Search Types
// ============================================================================

export interface SearchResult {
  type: 'contract' | 'transaction' | 'account' | 'event'
  relevance: number
  data: Contract | Transaction | AccountSearchResult | Event
}

export interface AccountSearchResult {
  account: string
  transactionCount: number
  totalFees: number
  firstTransaction: string
  lastTransaction: string
}

export interface SearchSuggestion {
  type: 'contract' | 'account' | 'eventType'
  value: string
  label: string
  metadata?: any
}

export interface SearchFilters {
  type?: 'contract' | 'transaction' | 'account' | 'all'
  limit?: number
  offset?: number
}

// ============================================================================
// Query Parameters
// ============================================================================

export interface PaginationParams {
  page?: number
  limit?: number
  offset?: number
}

export interface LedgerRangeParams {
  fromLedger?: number
  toLedger?: number
}

export interface EventFilterParams extends PaginationParams, LedgerRangeParams {
  contractId?: string
  eventTypes?: string[]
}

export interface ContractFilterParams extends PaginationParams {
  active?: boolean
  orderBy?: 'first_ledger' | 'last_ledger' | 'total_events' | 'total_transactions'
  orderDirection?: 'ASC' | 'DESC'
}

export interface TransactionFilterParams extends PaginationParams, LedgerRangeParams {
  status?: 'SUCCESS' | 'FAILED'
  sourceAccount?: string
}

export interface SearchParams {
  q: string
  type?: 'contract' | 'transaction' | 'account'
  limit?: number
  offset?: number
}

// ============================================================================
// Client Configuration
// ============================================================================

export interface ContraceClientConfig {
  baseUrl: string
  apiKey?: string
  timeout?: number
  retries?: number
  userAgent?: string
}

export interface ContraceClientOptions {
  timeout?: number
  retries?: number
  headers?: Record<string, string>
}

// ============================================================================
// Error Types
// ============================================================================

export interface ContraceErrorData {
  message: string
  code: string
  statusCode: number
  details?: any
}

// ============================================================================
// Validation Types (Zod schemas would be generated from these)
// ============================================================================

export const ContractStatusValues = ['active', 'inactive'] as const
export type ContractStatus = typeof ContractStatusValues[number]

export const TransactionStatusValues = ['SUCCESS', 'FAILED'] as const
export type TransactionStatus = typeof TransactionStatusValues[number]

export const NetworkStatusValues = ['healthy', 'unhealthy'] as const
export type NetworkStatus = typeof NetworkStatusValues[number]

export const SearchTypeValues = ['contract', 'transaction', 'account', 'event'] as const
export type SearchType = typeof SearchTypeValues[number]

export const OrderDirectionValues = ['ASC', 'DESC'] as const
export type OrderDirection = typeof OrderDirectionValues[number]

export const OrderByValues = ['first_ledger', 'last_ledger', 'total_events', 'total_transactions'] as const
export type OrderBy = typeof OrderByValues[number]

// ============================================================================
// Utility Types
// ============================================================================

export type RequiredFields<T, K extends keyof T> = T & Required<Pick<T, K>>
export type OptionalFields<T, K extends keyof T> = T & Partial<Pick<T, K>>

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P]
}

export type ApiResult<T> = Promise<T>
export type PaginatedApiResult<T> = Promise<PaginatedResponse<T>>

// ============================================================================
// Type Guards
// ============================================================================

export function isContract(obj: any): obj is Contract {
  return obj && typeof obj === 'object' && 'contract_id' in obj && 'first_ledger' in obj
}

export function isTransaction(obj: any): obj is Transaction {
  return obj && typeof obj === 'object' && 'hash' in obj && 'ledger' in obj && 'source_account' in obj
}

export function isEvent(obj: any): obj is Event {
  return obj && typeof obj === 'object' && 'id' in obj && 'contract_id' in obj && 'event_type' in obj
}

export function isPaginatedResponse<T>(obj: any): obj is PaginatedResponse<T> {
  return obj && typeof obj === 'object' && 'data' in obj && 'meta' in obj && Array.isArray(obj.data)
}

export function isErrorResponse(obj: any): obj is ErrorResponse {
  return obj && typeof obj === 'object' && 'error' in obj && 'code' in obj
}

// ============================================================================
// Export All Types
// ============================================================================

export type {
  // Re-export commonly used types for convenience
  Contract as Contract,
  Event as Event,
  Transaction as Transaction,
  ContractState as ContractState,
  NetworkStats as NetworkStats,
  SearchResult as SearchResult,
  PaginatedResponse as PaginatedResponse,
  ContraceClientConfig as ContraceClientConfig,
  ContraceErrorData as ContraceErrorData,
}
