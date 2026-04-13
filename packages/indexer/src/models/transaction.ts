import { Database } from '../db'
import { DecodedTransaction } from '../event-parser'

export interface TransactionRecord {
  id: number
  hash: string
  ledger: number
  source_account: string
  fee: number
  status: 'SUCCESS' | 'FAILED'
  operations: any[]
  created_at: Date
  updated_at: Date
}

export class TransactionModel {
  constructor(private db: Database) {}

  async create(transaction: DecodedTransaction): Promise<TransactionRecord> {
    const query = `
      INSERT INTO transactions (hash, ledger, source_account, fee, status, operations)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (hash) DO UPDATE SET
        ledger = EXCLUDED.ledger,
        source_account = EXCLUDED.source_account,
        fee = EXCLUDED.fee,
        status = EXCLUDED.status,
        operations = EXCLUDED.operations,
        updated_at = NOW()
      RETURNING *
    `
    
    const result = await this.db.query(query, [
      transaction.hash,
      transaction.ledger,
      transaction.sourceAccount,
      transaction.fee,
      transaction.status,
      JSON.stringify(transaction.operations),
    ])

    return this.mapRowToTransaction(result.rows[0])
  }

  async createBatch(transactions: DecodedTransaction[]): Promise<TransactionRecord[]> {
    if (transactions.length === 0) return []

    const values = transactions.map(transaction => [
      transaction.hash,
      transaction.ledger,
      transaction.sourceAccount,
      transaction.fee,
      transaction.status,
      JSON.stringify(transaction.operations),
    ])

    const query = `
      INSERT INTO transactions (hash, ledger, source_account, fee, status, operations)
      VALUES ${values.map((_, index) => 
        `($${index * 6 + 1}, $${index * 6 + 2}, $${index * 6 + 3}, $${index * 6 + 4}, $${index * 6 + 5}, $${index * 6 + 6})`
      ).join(', ')}
      ON CONFLICT (hash) DO UPDATE SET
        ledger = EXCLUDED.ledger,
        source_account = EXCLUDED.source_account,
        fee = EXCLUDED.fee,
        status = EXCLUDED.status,
        operations = EXCLUDED.operations,
        updated_at = NOW()
      RETURNING *
    `

    const flatValues = values.flat()
    const result = await this.db.query(query, flatValues)

    return result.rows.map(row => this.mapRowToTransaction(row))
  }

  async findByHash(hash: string): Promise<TransactionRecord | null> {
    const query = 'SELECT * FROM transactions WHERE hash = $1'
    const result = await this.db.query(query, [hash])
    
    return result.rows.length > 0 ? this.mapRowToTransaction(result.rows[0]) : null
  }

  async findByLedger(ledger: number): Promise<TransactionRecord[]> {
    const query = 'SELECT * FROM transactions WHERE ledger = $1 ORDER BY created_at ASC'
    const result = await this.db.query(query, [ledger])
    
    return result.rows.map(row => this.mapRowToTransaction(row))
  }

  async findByLedgerRange(fromLedger: number, toLedger: number): Promise<TransactionRecord[]> {
    const query = `
      SELECT * FROM transactions 
      WHERE ledger >= $1 AND ledger <= $2 
      ORDER BY ledger ASC, created_at ASC
    `
    const result = await this.db.query(query, [fromLedger, toLedger])
    
    return result.rows.map(row => this.mapRowToTransaction(row))
  }

  async findBySourceAccount(
    sourceAccount: string,
    options: {
      limit?: number
      offset?: number
      fromLedger?: number
      toLedger?: number
      status?: 'SUCCESS' | 'FAILED'
    } = {}
  ): Promise<TransactionRecord[]> {
    let query = 'SELECT * FROM transactions WHERE source_account = $1'
    const params: any[] = [sourceAccount]
    let paramIndex = 2

    if (options.fromLedger !== undefined) {
      query += ` AND ledger >= $${paramIndex}`
      params.push(options.fromLedger)
      paramIndex++
    }

    if (options.toLedger !== undefined) {
      query += ` AND ledger <= $${paramIndex}`
      params.push(options.toLedger)
      paramIndex++
    }

    if (options.status !== undefined) {
      query += ` AND status = $${paramIndex}`
      params.push(options.status)
      paramIndex++
    }

    query += ' ORDER BY ledger DESC, created_at DESC'

    if (options.limit !== undefined) {
      query += ` LIMIT $${paramIndex}`
      params.push(options.limit)
      paramIndex++
    }

    if (options.offset !== undefined) {
      query += ` OFFSET $${paramIndex}`
      params.push(options.offset)
    }

    const result = await this.db.query(query, params)
    return result.rows.map(row => this.mapRowToTransaction(row))
  }

  async getTransactionCount(
    options: {
      fromLedger?: number
      toLedger?: number
      status?: 'SUCCESS' | 'FAILED'
      sourceAccount?: string
    } = {}
  ): Promise<number> {
    let query = 'SELECT COUNT(*) as count FROM transactions'
    const params: any[] = []
    let paramIndex = 1

    const whereConditions: string[] = []

    if (options.fromLedger !== undefined) {
      whereConditions.push(`ledger >= $${paramIndex}`)
      params.push(options.fromLedger)
      paramIndex++
    }

    if (options.toLedger !== undefined) {
      whereConditions.push(`ledger <= $${paramIndex}`)
      params.push(options.toLedger)
      paramIndex++
    }

    if (options.status !== undefined) {
      whereConditions.push(`status = $${paramIndex}`)
      params.push(options.status)
      paramIndex++
    }

    if (options.sourceAccount !== undefined) {
      whereConditions.push(`source_account = $${paramIndex}`)
      params.push(options.sourceAccount)
      paramIndex++
    }

    if (whereConditions.length > 0) {
      query += ' WHERE ' + whereConditions.join(' AND ')
    }

    const result = await this.db.query(query, params)
    return parseInt(result.rows[0].count)
  }

  async getLatestTransaction(): Promise<TransactionRecord | null> {
    const query = 'SELECT * FROM transactions ORDER BY ledger DESC, created_at DESC LIMIT 1'
    const result = await this.db.query(query)
    
    return result.rows.length > 0 ? this.mapRowToTransaction(result.rows[0]) : null
  }

  async getLatestTransactionForAccount(sourceAccount: string): Promise<TransactionRecord | null> {
    const query = `
      SELECT * FROM transactions 
      WHERE source_account = $1 
      ORDER BY ledger DESC, created_at DESC 
      LIMIT 1
    `
    const result = await this.db.query(query, [sourceAccount])
    
    return result.rows.length > 0 ? this.mapRowToTransaction(result.rows[0]) : null
  }

  async getTransactionStatistics(
    timeRange?: { from: Date; to: Date }
  ): Promise<{
    totalTransactions: number
    successfulTransactions: number
    failedTransactions: number
    totalFees: number
    averageFee: number
    uniqueAccounts: number
  }> {
    let query = `
      SELECT 
        COUNT(*) as total_transactions,
        COUNT(CASE WHEN status = 'SUCCESS' THEN 1 END) as successful_transactions,
        COUNT(CASE WHEN status = 'FAILED' THEN 1 END) as failed_transactions,
        SUM(fee) as total_fees,
        AVG(fee) as average_fee,
        COUNT(DISTINCT source_account) as unique_accounts
      FROM transactions
    `
    const params: any[] = []
    let paramIndex = 1

    const whereConditions: string[] = []

    if (timeRange) {
      whereConditions.push(`created_at >= $${paramIndex}`)
      params.push(timeRange.from)
      paramIndex++
      
      whereConditions.push(`created_at <= $${paramIndex}`)
      params.push(timeRange.to)
      paramIndex++
    }

    if (whereConditions.length > 0) {
      query += ' WHERE ' + whereConditions.join(' AND ')
    }

    const result = await this.db.query(query, params)
    const stats = result.rows[0]

    return {
      totalTransactions: parseInt(stats.total_transactions),
      successfulTransactions: parseInt(stats.successful_transactions),
      failedTransactions: parseInt(stats.failed_transactions),
      totalFees: parseInt(stats.total_fees) || 0,
      averageFee: parseFloat(stats.average_fee) || 0,
      uniqueAccounts: parseInt(stats.unique_accounts),
    }
  }

  async getTopAccountsByTransactionCount(
    limit: number = 10,
    timeRange?: { from: Date; to: Date }
  ): Promise<Array<{ source_account: string; transaction_count: number }>> {
    let query = `
      SELECT source_account, COUNT(*) as transaction_count
      FROM transactions
    `
    const params: any[] = []
    let paramIndex = 1

    const whereConditions: string[] = []

    if (timeRange) {
      whereConditions.push(`created_at >= $${paramIndex}`)
      params.push(timeRange.from)
      paramIndex++
      
      whereConditions.push(`created_at <= $${paramIndex}`)
      params.push(timeRange.to)
      paramIndex++
    }

    if (whereConditions.length > 0) {
      query += ' WHERE ' + whereConditions.join(' AND ')
    }

    query += `
      GROUP BY source_account
      ORDER BY transaction_count DESC
      LIMIT $${paramIndex}
    `
    params.push(limit)

    const result = await this.db.query(query, params)
    return result.rows
  }

  async deleteOldTransactions(olderThanLedger: number): Promise<number> {
    const query = 'DELETE FROM transactions WHERE ledger < $1 RETURNING hash'
    const result = await this.db.query(query, [olderThanLedger])
    return result.rows.length
  }

  private mapRowToTransaction(row: any): TransactionRecord {
    return {
      id: parseInt(row.id),
      hash: row.hash,
      ledger: parseInt(row.ledger),
      source_account: row.source_account,
      fee: parseInt(row.fee),
      status: row.status,
      operations: Array.isArray(row.operations) ? row.operations : JSON.parse(row.operations || '[]'),
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    }
  }
}
