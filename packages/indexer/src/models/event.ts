import { Database } from '../db'
import { DecodedEvent } from '../event-parser'

export interface EventRecord {
  id: string
  contract_id: string
  ledger: number
  timestamp: Date
  event_type: string
  topics: string[]
  data: any
  transaction_hash: string
  created_at: Date
  updated_at: Date
}

export class EventModel {
  constructor(private db: Database) {}

  async create(event: DecodedEvent): Promise<EventRecord> {
    const query = `
      INSERT INTO events (id, contract_id, ledger, timestamp, event_type, topics, data, transaction_hash)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (id) DO UPDATE SET
        contract_id = EXCLUDED.contract_id,
        ledger = EXCLUDED.ledger,
        timestamp = EXCLUDED.timestamp,
        event_type = EXCLUDED.event_type,
        topics = EXCLUDED.topics,
        data = EXCLUDED.data,
        transaction_hash = EXCLUDED.transaction_hash,
        updated_at = NOW()
      RETURNING *
    `
    
    const result = await this.db.query(query, [
      event.id,
      event.contractId,
      event.ledger,
      event.timestamp,
      event.eventType,
      JSON.stringify(event.topics),
      JSON.stringify(event.data),
      event.transactionHash,
    ])

    return this.mapRowToEvent(result.rows[0])
  }

  async createBatch(events: DecodedEvent[]): Promise<EventRecord[]> {
    if (events.length === 0) return []

    const values = events.map(event => [
      event.id,
      event.contractId,
      event.ledger,
      event.timestamp,
      event.eventType,
      JSON.stringify(event.topics),
      JSON.stringify(event.data),
      event.transactionHash,
    ])

    const query = `
      INSERT INTO events (id, contract_id, ledger, timestamp, event_type, topics, data, transaction_hash)
      VALUES ${values.map((_, index) => 
        `($${index * 8 + 1}, $${index * 8 + 2}, $${index * 8 + 3}, $${index * 8 + 4}, $${index * 8 + 5}, $${index * 8 + 6}, $${index * 8 + 7}, $${index * 8 + 8})`
      ).join(', ')}
      ON CONFLICT (id) DO UPDATE SET
        contract_id = EXCLUDED.contract_id,
        ledger = EXCLUDED.ledger,
        timestamp = EXCLUDED.timestamp,
        event_type = EXCLUDED.event_type,
        topics = EXCLUDED.topics,
        data = EXCLUDED.data,
        transaction_hash = EXCLUDED.transaction_hash,
        updated_at = NOW()
      RETURNING *
    `

    const flatValues = values.flat()
    const result = await this.db.query(query, flatValues)

    return result.rows.map(row => this.mapRowToEvent(row))
  }

  async findById(id: string): Promise<EventRecord | null> {
    const query = 'SELECT * FROM events WHERE id = $1'
    const result = await this.db.query(query, [id])
    
    return result.rows.length > 0 ? this.mapRowToEvent(result.rows[0]) : null
  }

  async findByContractId(
    contractId: string, 
    options: {
      limit?: number
      offset?: number
      fromLedger?: number
      toLedger?: number
      eventTypes?: string[]
    } = {}
  ): Promise<EventRecord[]> {
    let query = 'SELECT * FROM events WHERE contract_id = $1'
    const params: any[] = [contractId]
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

    if (options.eventTypes && options.eventTypes.length > 0) {
      query += ` AND event_type = ANY($${paramIndex})`
      params.push(options.eventTypes)
      paramIndex++
    }

    query += ' ORDER BY ledger DESC, timestamp DESC'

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
    return result.rows.map(row => this.mapRowToEvent(row))
  }

  async findByTransactionHash(transactionHash: string): Promise<EventRecord[]> {
    const query = 'SELECT * FROM events WHERE transaction_hash = $1 ORDER BY timestamp ASC'
    const result = await this.db.query(query, [transactionHash])
    
    return result.rows.map(row => this.mapRowToEvent(row))
  }

  async findByLedgerRange(fromLedger: number, toLedger: number): Promise<EventRecord[]> {
    const query = `
      SELECT * FROM events 
      WHERE ledger >= $1 AND ledger <= $2 
      ORDER BY ledger ASC, timestamp ASC
    `
    const result = await this.db.query(query, [fromLedger, toLedger])
    
    return result.rows.map(row => this.mapRowToEvent(row))
  }

  async getEventTypes(contractId?: string): Promise<string[]> {
    let query = 'SELECT DISTINCT event_type FROM events'
    const params: any[] = []

    if (contractId) {
      query += ' WHERE contract_id = $1'
      params.push(contractId)
    }

    query += ' ORDER BY event_type'

    const result = await this.db.query(query, params)
    return result.rows.map(row => row.event_type)
  }

  async getEventCount(
    contractId?: string,
    options: {
      fromLedger?: number
      toLedger?: number
      eventTypes?: string[]
    } = {}
  ): Promise<number> {
    let query = 'SELECT COUNT(*) as count FROM events'
    const params: any[] = []
    let paramIndex = 1

    const whereConditions: string[] = []

    if (contractId) {
      whereConditions.push(`contract_id = $${paramIndex}`)
      params.push(contractId)
      paramIndex++
    }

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

    if (options.eventTypes && options.eventTypes.length > 0) {
      whereConditions.push(`event_type = ANY($${paramIndex})`)
      params.push(options.eventTypes)
      paramIndex++
    }

    if (whereConditions.length > 0) {
      query += ' WHERE ' + whereConditions.join(' AND ')
    }

    const result = await this.db.query(query, params)
    return parseInt(result.rows[0].count)
  }

  async getLatestEventForContract(contractId: string): Promise<EventRecord | null> {
    const query = `
      SELECT * FROM events 
      WHERE contract_id = $1 
      ORDER BY ledger DESC, timestamp DESC 
      LIMIT 1
    `
    const result = await this.db.query(query, [contractId])
    
    return result.rows.length > 0 ? this.mapRowToEvent(result.rows[0]) : null
  }

  async deleteOldEvents(olderThanLedger: number): Promise<number> {
    const query = 'DELETE FROM events WHERE ledger < $1 RETURNING id'
    const result = await this.db.query(query, [olderThanLedger])
    return result.rows.length
  }

  async getEventStatistics(
    contractId?: string,
    timeRange?: { from: Date; to: Date }
  ): Promise<{
    totalEvents: number
    uniqueContracts: number
    uniqueTransactions: number
    eventTypes: Array<{ event_type: string; count: number }>
  }> {
    let query = `
      SELECT 
        COUNT(*) as total_events,
        COUNT(DISTINCT contract_id) as unique_contracts,
        COUNT(DISTINCT transaction_hash) as unique_transactions
      FROM events
    `
    const params: any[] = []
    let paramIndex = 1

    const whereConditions: string[] = []

    if (contractId) {
      whereConditions.push(`contract_id = $${paramIndex}`)
      params.push(contractId)
      paramIndex++
    }

    if (timeRange) {
      whereConditions.push(`timestamp >= $${paramIndex}`)
      params.push(timeRange.from)
      paramIndex++
      
      whereConditions.push(`timestamp <= $${paramIndex}`)
      params.push(timeRange.to)
      paramIndex++
    }

    if (whereConditions.length > 0) {
      query += ' WHERE ' + whereConditions.join(' AND ')
    }

    const statsResult = await this.db.query(query, params)
    const stats = statsResult.rows[0]

    // Get event type distribution
    let eventTypeQuery = `
      SELECT event_type, COUNT(*) as count 
      FROM events
    `
    const eventTypeParams: any[] = []
    let eventTypeParamIndex = 1

    const eventTypeWhereConditions: string[] = []

    if (contractId) {
      eventTypeWhereConditions.push(`contract_id = $${eventTypeParamIndex}`)
      eventTypeParams.push(contractId)
      eventTypeParamIndex++
    }

    if (timeRange) {
      eventTypeWhereConditions.push(`timestamp >= $${eventTypeParamIndex}`)
      eventTypeParams.push(timeRange.from)
      eventTypeParamIndex++
      
      eventTypeWhereConditions.push(`timestamp <= $${eventTypeParamIndex}`)
      eventTypeParams.push(timeRange.to)
      eventTypeParamIndex++
    }

    if (eventTypeWhereConditions.length > 0) {
      eventTypeQuery += ' WHERE ' + eventTypeWhereConditions.join(' AND ')
    }

    eventTypeQuery += ' GROUP BY event_type ORDER BY count DESC'

    const eventTypesResult = await this.db.query(eventTypeQuery, eventTypeParams)

    return {
      totalEvents: parseInt(stats.total_events),
      uniqueContracts: parseInt(stats.unique_contracts),
      uniqueTransactions: parseInt(stats.unique_transactions),
      eventTypes: eventTypesResult.rows,
    }
  }

  private mapRowToEvent(row: any): EventRecord {
    return {
      id: row.id,
      contract_id: row.contract_id,
      ledger: parseInt(row.ledger),
      timestamp: new Date(row.timestamp),
      event_type: row.event_type,
      topics: Array.isArray(row.topics) ? row.topics : JSON.parse(row.topics || '[]'),
      data: typeof row.data === 'object' ? row.data : JSON.parse(row.data || '{}'),
      transaction_hash: row.transaction_hash,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    }
  }
}
