import { Server, Api } from 'soroban-client'
import axios from 'axios'

export interface StellarConfig {
  network: 'testnet' | 'mainnet' | 'futurenet'
  rpcUrl: string
  horizonUrl: string
}

export interface GetEventsRequest {
  startLedger?: number
  endLedger?: number
  filters?: EventFilter[]
  limit?: number
}

export interface EventFilter {
  type: 'contract' | 'system'
  contractIds?: string[]
  topics?: string[][]
}

export interface ParsedEvent {
  id: string
  type: 'contract' | 'system'
  contractId?: string
  topics: string[]
  data: string
  ledger: number
  timestamp: Date
  transactionHash: string
}

export interface ParsedTransaction {
  hash: string
  ledger: number
  sourceAccount: string
  fee: number
  status: 'SUCCESS' | 'FAILED'
  operations: ParsedOperation[]
  timestamp: Date
}

export interface ParsedOperation {
  id: string
  type: string
  sourceAccount?: string
  contractId?: string
  functionName?: string
  args?: any[]
}

export class StellarClient {
  private sorobanServer: Server
  private config: StellarConfig
  private lastLedger: number = 0

  constructor(config: StellarConfig) {
    this.config = config
    this.sorobanServer = new Server(config.rpcUrl)
  }

  async getLatestLedger(): Promise<number> {
    try {
      const latestLedger = await this.sorobanServer.getLatestLedger()
      this.lastLedger = latestLedger.sequence
      return this.lastLedger
    } catch (error) {
      console.error('Failed to get latest ledger:', error)
      throw error
    }
  }

  async getEvents(request: GetEventsRequest): Promise<ParsedEvent[]> {
    try {
      const events = await this.sorobanServer.getEvents({
        startLedger: request.startLedger,
        endLedger: request.endLedger,
        filters: request.filters,
        limit: request.limit || 100,
      })

      return events.events.map(event => this.parseEvent(event))
    } catch (error) {
      console.error('Failed to get events:', error)
      throw error
    }
  }

  async getTransaction(hash: string): Promise<ParsedTransaction | null> {
    try {
      const transaction = await this.sorobanServer.getTransaction(hash)
      if (!transaction) {
        return null
      }

      return this.parseTransaction(transaction)
    } catch (error) {
      console.error(`Failed to get transaction ${hash}:`, error)
      return null
    }
  }

  async getLedger(ledger: number): Promise<Api.LedgerEntry | null> {
    try {
      const ledgerData = await this.sorobanServer.getLedger(ledger)
      return ledgerData
    } catch (error) {
      console.error(`Failed to get ledger ${ledger}:`, error)
      return null
    }
  }

  async getContractData(contractId: string, key: string): Promise<any> {
    try {
      const result = await this.sorobanServer.getContractData(contractId, key)
      return result
    } catch (error) {
      console.error(`Failed to get contract data for ${contractId}:`, error)
      return null
    }
  }

  async simulateTransaction(transactionXdr: string): Promise<any> {
    try {
      const result = await this.sorobanServer.simulateTransaction(transactionXdr)
      return result
    } catch (error) {
      console.error('Failed to simulate transaction:', error)
      throw error
    }
  }

  private parseEvent(event: Api.Event): ParsedEvent {
    return {
      id: event.id,
      type: event.type === 'contract' ? 'contract' : 'system',
      contractId: event.contractId?.toString(),
      topics: event.topics.map(topic => topic.toString()),
      data: event.data.toString(),
      ledger: event.ledger,
      timestamp: new Date(event.timestamp * 1000), // Convert from seconds to milliseconds
      transactionHash: event.transactionHash.toString(),
    }
  }

  private parseTransaction(transaction: Api.GetTransactionResponse): ParsedTransaction {
    return {
      hash: transaction.hash.toString(),
      ledger: transaction.ledger,
      sourceAccount: transaction.sourceAccount.toString(),
      fee: transaction.fee,
      status: transaction.status === 'SUCCESS' ? 'SUCCESS' : 'FAILED',
      operations: transaction.operations.map(op => this.parseOperation(op)),
      timestamp: new Date(transaction.timestamp * 1000),
    }
  }

  private parseOperation(operation: Api.Operation): ParsedOperation {
    const parsed: ParsedOperation = {
      id: operation.id,
      type: operation.type,
      sourceAccount: operation.sourceAccount?.toString(),
    }

    if (operation.type === 'invoke_contract_function') {
      parsed.contractId = operation.contractId?.toString()
      parsed.functionName = operation.functionName
      parsed.args = operation.args
    }

    return parsed
  }

  // Health check
  async healthCheck(): Promise<boolean> {
    try {
      await this.getLatestLedger()
      return true
    } catch (error) {
      console.error('Stellar client health check failed:', error)
      return false
    }
  }

  // Get network info
  getNetworkInfo(): StellarConfig {
    return { ...this.config }
  }

  // Get last processed ledger
  getLastLedger(): number {
    return this.lastLedger
  }

  // Set last processed ledger
  setLastLedger(ledger: number): void {
    this.lastLedger = ledger
  }
}

export function createStellarClientFromEnv(): StellarClient {
  const network = (process.env.STELLAR_NETWORK || 'testnet') as 'testnet' | 'mainnet' | 'futurenet'
  const rpcUrl = process.env.STELLAR_RPC_URL || getDefaultRpcUrl(network)
  const horizonUrl = process.env.STELLAR_HORIZON_URL || getDefaultHorizonUrl(network)

  return new StellarClient({
    network,
    rpcUrl,
    horizonUrl,
  })
}

function getDefaultRpcUrl(network: string): string {
  switch (network) {
    case 'testnet':
      return 'https://soroban-testnet.stellar.org'
    case 'mainnet':
      return 'https://soroban.stellar.org'
    case 'futurenet':
      return 'https://soroban-futurenet.stellar.org'
    default:
      throw new Error(`Unknown network: ${network}`)
  }
}

function getDefaultHorizonUrl(network: string): string {
  switch (network) {
    case 'testnet':
      return 'https://horizon-testnet.stellar.org'
    case 'mainnet':
      return 'https://horizon.stellar.org'
    case 'futurenet':
      return 'https://horizon-futurenet.stellar.org'
    default:
      throw new Error(`Unknown network: ${network}`)
  }
}
