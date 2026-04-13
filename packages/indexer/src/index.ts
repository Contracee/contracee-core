import dotenv from 'dotenv'
import { Database, createDatabaseFromEnv } from './db'
import { StellarClient, createStellarClientFromEnv } from './stellar-client'
import { EventParser } from './event-parser'
import { EventModel } from './models/event'
import { TransactionModel } from './models/transaction'
import { ContractModel } from './models/contract'

// Load environment variables
dotenv.config()

export interface IndexerConfig {
  pollIntervalMs: number
  batchSize: number
  maxRetries: number
  retryDelayMs: number
}

export class ContraceIndexer {
  private db: Database
  private stellarClient: StellarClient
  private eventParser: EventParser
  private eventModel: EventModel
  private transactionModel: TransactionModel
  private contractModel: ContractModel
  private config: IndexerConfig
  private isRunning: boolean = false
  private lastProcessedLedger: number = 0
  private retryCount: number = 0

  constructor(config?: Partial<IndexerConfig>) {
    this.config = {
      pollIntervalMs: parseInt(process.env.INDEXER_POLL_INTERVAL_MS || '5000'),
      batchSize: parseInt(process.env.INDEXER_BATCH_SIZE || '100'),
      maxRetries: parseInt(process.env.INDEXER_MAX_RETRIES || '5'),
      retryDelayMs: parseInt(process.env.INDEXER_RETRY_DELAY_MS || '1000'),
      ...config,
    }

    // Initialize components
    this.db = createDatabaseFromEnv()
    this.stellarClient = createStellarClientFromEnv()
    this.eventParser = new EventParser()
    this.eventModel = new EventModel(this.db)
    this.transactionModel = new TransactionModel(this.db)
    this.contractModel = new ContractModel(this.db)
  }

  async start(): Promise<void> {
    console.log('Starting Contrace Indexer...')
    
    try {
      // Check database connection
      const dbHealthy = await this.db.healthCheck()
      if (!dbHealthy) {
        throw new Error('Database health check failed')
      }

      // Check Stellar connection
      const stellarHealthy = await this.stellarClient.healthCheck()
      if (!stellarHealthy) {
        throw new Error('Stellar client health check failed')
      }

      // Run migrations
      console.log('Running database migrations...')
      await this.db.migrate()
      console.log('Migrations completed')

      // Get last processed ledger
      await this.loadLastProcessedLedger()

      // Start indexing loop
      this.isRunning = true
      console.log(`Indexer started. Last processed ledger: ${this.lastProcessedLedger}`)
      console.log(`Network: ${this.stellarClient.getNetworkInfo().network}`)
      console.log(`Poll interval: ${this.config.pollIntervalMs}ms`)

      await this.indexingLoop()
    } catch (error) {
      console.error('Failed to start indexer:', error)
      throw error
    }
  }

  async stop(): Promise<void> {
    console.log('Stopping Contrace Indexer...')
    this.isRunning = false
    await this.db.close()
    console.log('Indexer stopped')
  }

  private async indexingLoop(): Promise<void> {
    while (this.isRunning) {
      try {
        await this.processNewLedgers()
        this.retryCount = 0 // Reset retry count on success
        
        // Wait before next poll
        await this.sleep(this.config.pollIntervalMs)
      } catch (error) {
        console.error('Error in indexing loop:', error)
        
        this.retryCount++
        if (this.retryCount >= this.config.maxRetries) {
          console.error(`Max retries (${this.config.maxRetries}) exceeded. Stopping indexer.`)
          break
        }
        
        console.log(`Retrying in ${this.config.retryDelayMs}ms... (Attempt ${this.retryCount}/${this.config.maxRetries})`)
        await this.sleep(this.config.retryDelayMs)
      }
    }
  }

  private async processNewLedgers(): Promise<void> {
    const latestLedger = await this.stellarClient.getLatestLedger()
    
    if (latestLedger <= this.lastProcessedLedger) {
      // No new ledgers to process
      return
    }

    console.log(`Processing ledgers ${this.lastProcessedLedger + 1} to ${latestLedger}`)

    // Process in batches to avoid overwhelming the system
    const batchSize = this.config.batchSize
    let currentLedger = this.lastProcessedLedger + 1

    while (currentLedger <= latestLedger && this.isRunning) {
      const endLedger = Math.min(currentLedger + batchSize - 1, latestLedger)
      
      try {
        await this.processLedgerBatch(currentLedger, endLedger)
        this.lastProcessedLedger = endLedger
        currentLedger = endLedger + 1
        
        // Save progress
        await this.saveLastProcessedLedger()
      } catch (error) {
        console.error(`Error processing ledger batch ${currentLedger}-${endLedger}:`, error)
        throw error
      }
    }

    console.log(`Processed up to ledger ${this.lastProcessedLedger}`)
  }

  private async processLedgerBatch(startLedger: number, endLedger: number): Promise<void> {
    // Get events from Stellar
    const events = await this.stellarClient.getEvents({
      startLedger,
      endLedger,
      limit: this.config.batchSize,
    })

    if (events.length === 0) {
      return
    }

    console.log(`Found ${events.length} events in ledgers ${startLedger}-${endLedger}`)

    // Parse events
    const decodedEvents = this.eventParser.batchProcessEvents(events)
    console.log(`Successfully decoded ${decodedEvents.length} events`)

    // Get unique transaction hashes
    const transactionHashes = [...new Set(decodedEvents.map(event => event.transactionHash))]
    
    // Fetch transaction details
    const transactions = []
    for (const hash of transactionHashes) {
      const transaction = await this.stellarClient.getTransaction(hash)
      if (transaction) {
        transactions.push(transaction)
      }
    }

    const decodedTransactions = this.eventParser.batchProcessTransactions(transactions)
    console.log(`Fetched and decoded ${decodedTransactions.length} transactions`)

    // Process in database transaction
    await this.db.transaction(async (client) => {
      // Store events
      if (decodedEvents.length > 0) {
        await this.eventModel.createBatch(decodedEvents)
        console.log(`Stored ${decodedEvents.length} events`)
      }

      // Store transactions
      if (decodedTransactions.length > 0) {
        await this.transactionModel.createBatch(decodedTransactions)
        console.log(`Stored ${decodedTransactions.length} transactions`)
      }

      // Update contract records and state
      await this.updateContractRecords(decodedEvents, decodedTransactions)
    })
  }

  private async updateContractRecords(events: any[], transactions: any[]): Promise<void> {
    // Get unique contract IDs from events
    const contractIds = [...new Set(events.map(event => event.contractId).filter(Boolean))]

    for (const contractId of contractIds) {
      try {
        // Check if contract exists
        let contract = await this.contractModel.findByContractId(contractId)
        
        if (!contract) {
          // Create new contract record
          const firstLedger = Math.min(...events.filter(e => e.contractId === contractId).map(e => e.ledger))
          contract = await this.contractModel.create(contractId, firstLedger)
          console.log(`Created new contract record: ${contractId}`)
        }

        // Update contract activity
        const contractEvents = events.filter(e => e.contractId === contractId)
        const contractTransactions = transactions.filter(t => 
          contractEvents.some(e => e.transactionHash === t.hash)
        )

        await this.contractModel.updateActivity(
          contractId,
          Math.max(...contractEvents.map(e => e.ledger)),
          contractEvents.length,
          contractTransactions.length
        )

        // Process contract state changes
        const stateChanges = this.eventParser.parseContractStateChanges(contractEvents)
        if (stateChanges.length > 0) {
          await this.contractModel.upsertContractStateBatch(stateChanges)
          console.log(`Updated ${stateChanges.length} state entries for contract ${contractId}`)
        }
      } catch (error) {
        console.error(`Error updating contract ${contractId}:`, error)
      }
    }
  }

  private async loadLastProcessedLedger(): Promise<void> {
    try {
      // Get the latest transaction to determine the last processed ledger
      const latestTransaction = await this.transactionModel.getLatestTransaction()
      this.lastProcessedLedger = latestTransaction ? latestTransaction.ledger : 0
    } catch (error) {
      console.error('Error loading last processed ledger:', error)
      this.lastProcessedLedger = 0
    }
  }

  private async saveLastProcessedLedger(): Promise<void> {
    // In a production system, you might want to store this in a separate table
    // For now, we rely on the transactions table to track progress
  }

  private async sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  // Health check method
  async healthCheck(): Promise<{
    status: 'healthy' | 'unhealthy'
    lastProcessedLedger: number
    latestLedger: number
    lag: number
    databaseHealthy: boolean
    stellarHealthy: boolean
  }> {
    const databaseHealthy = await this.db.healthCheck()
    const stellarHealthy = await this.stellarClient.healthCheck()
    const latestLedger = await this.stellarClient.getLatestLedger()
    const lag = latestLedger - this.lastProcessedLedger

    return {
      status: (databaseHealthy && stellarHealthy && lag < 100) ? 'healthy' : 'unhealthy',
      lastProcessedLedger: this.lastProcessedLedger,
      latestLedger,
      lag,
      databaseHealthy,
      stellarHealthy,
    }
  }

  // Get indexer statistics
  async getStatistics(): Promise<{
    contracts: any
    events: any
    transactions: any
    health: any
  }> {
    const contractStats = await this.contractModel.getContractStatistics()
    const eventStats = await this.eventModel.getEventStatistics()
    const transactionStats = await this.transactionModel.getTransactionStatistics()
    const health = await this.healthCheck()

    return {
      contracts: contractStats,
      events: eventStats,
      transactions: transactionStats,
      health,
    }
  }
}

// CLI entry point
async function main(): Promise<void> {
  const indexer = new ContraceIndexer()

  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    console.log('\nReceived SIGINT. Shutting down gracefully...')
    await indexer.stop()
    process.exit(0)
  })

  process.on('SIGTERM', async () => {
    console.log('\nReceived SIGTERM. Shutting down gracefully...')
    await indexer.stop()
    process.exit(0)
  })

  try {
    await indexer.start()
  } catch (error) {
    console.error('Indexer failed to start:', error)
    process.exit(1)
  }
}

// Export for testing
export { ContraceIndexer }

// Run if called directly
if (require.main === module) {
  main().catch(console.error)
}
