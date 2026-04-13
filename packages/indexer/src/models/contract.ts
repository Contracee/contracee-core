import { Database } from '../db'
import { ContractStateChange } from '../event-parser'

export interface ContractRecord {
  id: number
  contract_id: string
  first_ledger: number
  last_ledger: number | null
  total_events: number
  total_transactions: number
  active: boolean
  created_at: Date
  updated_at: Date
}

export interface ContractStateRecord {
  id: number
  contract_id: string
  key: string
  value: any
  last_updated_ledger: number
  created_at: Date
  updated_at: Date
}

export class ContractModel {
  constructor(private db: Database) {}

  async create(contractId: string, firstLedger: number): Promise<ContractRecord> {
    const query = `
      INSERT INTO contracts (contract_id, first_ledger, last_ledger, total_events, total_transactions, active)
      VALUES ($1, $2, $2, 0, 0, true)
      ON CONFLICT (contract_id) DO UPDATE SET
        first_ledger = LEAST(contracts.first_ledger, EXCLUDED.first_ledger),
        updated_at = NOW()
      RETURNING *
    `
    
    const result = await this.db.query(query, [contractId, firstLedger])
    return this.mapRowToContract(result.rows[0])
  }

  async findByContractId(contractId: string): Promise<ContractRecord | null> {
    const query = 'SELECT * FROM contracts WHERE contract_id = $1'
    const result = await this.db.query(query, [contractId])
    
    return result.rows.length > 0 ? this.mapRowToContract(result.rows[0]) : null
  }

  async findAll(
    options: {
      limit?: number
      offset?: number
      active?: boolean
      orderBy?: 'first_ledger' | 'last_ledger' | 'total_events' | 'total_transactions'
      orderDirection?: 'ASC' | 'DESC'
    } = {}
  ): Promise<ContractRecord[]> {
    let query = 'SELECT * FROM contracts'
    const params: any[] = []
    let paramIndex = 1

    const whereConditions: string[] = []

    if (options.active !== undefined) {
      whereConditions.push(`active = $${paramIndex}`)
      params.push(options.active)
      paramIndex++
    }

    if (whereConditions.length > 0) {
      query += ' WHERE ' + whereConditions.join(' AND ')
    }

    const orderBy = options.orderBy || 'first_ledger'
    const orderDirection = options.orderDirection || 'DESC'
    query += ` ORDER BY ${orderBy} ${orderDirection}`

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
    return result.rows.map(row => this.mapRowToContract(row))
  }

  async updateActivity(contractId: string, ledger: number, eventCount: number = 0, transactionCount: number = 0): Promise<ContractRecord | null> {
    const query = `
      UPDATE contracts 
      SET 
        last_ledger = $2,
        total_events = total_events + $3,
        total_transactions = total_transactions + $4,
        updated_at = NOW()
      WHERE contract_id = $1
      RETURNING *
    `
    
    const result = await this.db.query(query, [contractId, ledger, eventCount, transactionCount])
    
    return result.rows.length > 0 ? this.mapRowToContract(result.rows[0]) : null
  }

  async setActive(contractId: string, active: boolean): Promise<ContractRecord | null> {
    const query = `
      UPDATE contracts 
      SET active = $2, updated_at = NOW()
      WHERE contract_id = $1
      RETURNING *
    `
    
    const result = await this.db.query(query, [contractId, active])
    
    return result.rows.length > 0 ? this.mapRowToContract(result.rows[0]) : null
  }

  async getContractCount(active?: boolean): Promise<number> {
    let query = 'SELECT COUNT(*) as count FROM contracts'
    const params: any[] = []

    if (active !== undefined) {
      query += ' WHERE active = $1'
      params.push(active)
    }

    const result = await this.db.query(query, params)
    return parseInt(result.rows[0].count)
  }

  async getMostActiveContracts(limit: number = 10): Promise<ContractRecord[]> {
    const query = `
      SELECT * FROM contracts 
      WHERE active = true 
      ORDER BY total_events DESC, total_transactions DESC 
      LIMIT $1
    `
    const result = await this.db.query(query, [limit])
    return result.rows.map(row => this.mapRowToContract(row))
  }

  async getRecentlyActiveContracts(limit: number = 10): Promise<ContractRecord[]> {
    const query = `
      SELECT * FROM contracts 
      WHERE active = true AND last_ledger IS NOT NULL
      ORDER BY last_ledger DESC 
      LIMIT $1
    `
    const result = await this.db.query(query, [limit])
    return result.rows.map(row => this.mapRowToContract(row))
  }

  // Contract State methods
  async upsertContractState(stateChange: ContractStateChange): Promise<ContractStateRecord> {
    const query = `
      INSERT INTO contract_state (contract_id, key, value, last_updated_ledger)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (contract_id, key) DO UPDATE SET
        value = EXCLUDED.value,
        last_updated_ledger = EXCLUDED.last_updated_ledger,
        updated_at = NOW()
      RETURNING *
    `
    
    const result = await this.db.query(query, [
      stateChange.contractId,
      stateChange.key,
      JSON.stringify(stateChange.value),
      stateChange.lastUpdatedLedger,
    ])

    return this.mapRowToContractState(result.rows[0])
  }

  async upsertContractStateBatch(stateChanges: ContractStateChange[]): Promise<ContractStateRecord[]> {
    if (stateChanges.length === 0) return []

    const values = stateChanges.map(change => [
      change.contractId,
      change.key,
      JSON.stringify(change.value),
      change.lastUpdatedLedger,
    ])

    const query = `
      INSERT INTO contract_state (contract_id, key, value, last_updated_ledger)
      VALUES ${values.map((_, index) => 
        `($${index * 4 + 1}, $${index * 4 + 2}, $${index * 4 + 3}, $${index * 4 + 4})`
      ).join(', ')}
      ON CONFLICT (contract_id, key) DO UPDATE SET
        value = EXCLUDED.value,
        last_updated_ledger = EXCLUDED.last_updated_ledger,
        updated_at = NOW()
      RETURNING *
    `

    const flatValues = values.flat()
    const result = await this.db.query(query, flatValues)

    return result.rows.map(row => this.mapRowToContractState(row))
  }

  async getContractState(contractId: string, key?: string): Promise<ContractStateRecord[]> {
    let query = 'SELECT * FROM contract_state WHERE contract_id = $1'
    const params: any[] = [contractId]

    if (key !== undefined) {
      query += ' AND key = $2'
      params.push(key)
    }

    query += ' ORDER BY key'

    const result = await this.db.query(query, params)
    return result.rows.map(row => this.mapRowToContractState(row))
  }

  async getContractStateHistory(
    contractId: string,
    key: string,
    fromLedger?: number,
    toLedger?: number
  ): Promise<ContractStateRecord[]> {
    let query = 'SELECT * FROM contract_state WHERE contract_id = $1 AND key = $2'
    const params: any[] = [contractId, key]
    let paramIndex = 3

    if (fromLedger !== undefined) {
      query += ` AND last_updated_ledger >= $${paramIndex}`
      params.push(fromLedger)
      paramIndex++
    }

    if (toLedger !== undefined) {
      query += ` AND last_updated_ledger <= $${paramIndex}`
      params.push(toLedger)
      paramIndex++
    }

    query += ' ORDER BY last_updated_ledger DESC'

    const result = await this.db.query(query, params)
    return result.rows.map(row => this.mapRowToContractState(row))
  }

  async deleteContractState(contractId: string, key?: string): Promise<number> {
    let query = 'DELETE FROM contract_state WHERE contract_id = $1'
    const params: any[] = [contractId]

    if (key !== undefined) {
      query += ' AND key = $2'
      params.push(key)
    }

    const result = await this.db.query(query, params)
    return result.rows.length
  }

  async getContractStateCount(contractId?: string): Promise<number> {
    let query = 'SELECT COUNT(*) as count FROM contract_state'
    const params: any[] = []

    if (contractId !== undefined) {
      query += ' WHERE contract_id = $1'
      params.push(contractId)
    }

    const result = await this.db.query(query, params)
    return parseInt(result.rows[0].count)
  }

  async getContractStatistics(): Promise<{
    totalContracts: number
    activeContracts: number
    totalEvents: number
    totalTransactions: number
    totalStateEntries: number
  }> {
    const query = `
      SELECT 
        COUNT(*) as total_contracts,
        COUNT(CASE WHEN active = true THEN 1 END) as active_contracts,
        SUM(total_events) as total_events,
        SUM(total_transactions) as total_transactions
      FROM contracts
    `
    
    const contractsResult = await this.db.query(query)
    const contractsStats = contractsResult.rows[0]

    const stateQuery = 'SELECT COUNT(*) as count FROM contract_state'
    const stateResult = await this.db.query(stateQuery)
    const stateCount = parseInt(stateResult.rows[0].count)

    return {
      totalContracts: parseInt(contractsStats.total_contracts),
      activeContracts: parseInt(contractsStats.active_contracts),
      totalEvents: parseInt(contractsStats.total_events) || 0,
      totalTransactions: parseInt(contractsStats.total_transactions) || 0,
      totalStateEntries: stateCount,
    }
  }

  private mapRowToContract(row: any): ContractRecord {
    return {
      id: parseInt(row.id),
      contract_id: row.contract_id,
      first_ledger: parseInt(row.first_ledger),
      last_ledger: row.last_ledger ? parseInt(row.last_ledger) : null,
      total_events: parseInt(row.total_events),
      total_transactions: parseInt(row.total_transactions),
      active: row.active,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    }
  }

  private mapRowToContractState(row: any): ContractStateRecord {
    return {
      id: parseInt(row.id),
      contract_id: row.contract_id,
      key: row.key,
      value: typeof row.value === 'object' ? row.value : JSON.parse(row.value || '{}'),
      last_updated_ledger: parseInt(row.last_updated_ledger),
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    }
  }
}
