import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { ContraceIndexer, IndexerConfig } from './index'
import { Database } from './db'
import { StellarClient } from './stellar-client'
import { EventParser } from './event-parser'

// Mock dependencies
vi.mock('./db')
vi.mock('./stellar-client')
vi.mock('./event-parser')

describe('ContraceIndexer', () => {
  let indexer: ContraceIndexer
  let mockDb: any
  let mockStellarClient: any
  let mockEventParser: any

  beforeEach(() => {
    // Setup mocks
    mockDb = {
      healthCheck: vi.fn().mockResolvedValue(true),
      migrate: vi.fn().mockResolvedValue(undefined),
      transaction: vi.fn().mockImplementation((callback) => callback({})),
      close: vi.fn().mockResolvedValue(undefined),
    }
    mockStellarClient = {
      healthCheck: vi.fn().mockResolvedValue(true),
      getLatestLedger: vi.fn().mockResolvedValue(100),
      getNetworkInfo: vi.fn().mockReturnValue({ network: 'testnet' }),
      getEvents: vi.fn().mockResolvedValue([]),
      getTransaction: vi.fn().mockResolvedValue(null),
    }
    mockEventParser = {
      batchProcessEvents: vi.fn().mockReturnValue([]),
      batchProcessTransactions: vi.fn().mockReturnValue([]),
      parseContractStateChanges: vi.fn().mockReturnValue([]),
    }

    // Mock the factory functions
    vi.mocked(require('./db').createDatabaseFromEnv).mockReturnValue(mockDb)
    vi.mocked(require('./stellar-client').createStellarClientFromEnv).mockReturnValue(mockStellarClient)

    const config: Partial<IndexerConfig> = {
      pollIntervalMs: 100,
      batchSize: 10,
      maxRetries: 3,
      retryDelayMs: 50,
    }

    indexer = new ContraceIndexer(config)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('constructor', () => {
    it('should initialize with default config', () => {
      const defaultIndexer = new ContraceIndexer()
      expect(defaultIndexer).toBeDefined()
    })

    it('should initialize with custom config', () => {
      const customConfig: Partial<IndexerConfig> = {
        pollIntervalMs: 1000,
        batchSize: 50,
      }
      const customIndexer = new ContraceIndexer(customConfig)
      expect(customIndexer).toBeDefined()
    })
  })

  describe('healthCheck', () => {
    it('should return healthy status when all checks pass', async () => {
      const health = await indexer.healthCheck()
      expect(health.status).toBe('healthy')
      expect(health.databaseHealthy).toBe(true)
      expect(health.stellarHealthy).toBe(true)
    })

    it('should return unhealthy status when database fails', async () => {
      mockDb.healthCheck.mockResolvedValue(false)
      const health = await indexer.healthCheck()
      expect(health.status).toBe('unhealthy')
      expect(health.databaseHealthy).toBe(false)
    })

    it('should return unhealthy status when stellar client fails', async () => {
      mockStellarClient.healthCheck.mockResolvedValue(false)
      const health = await indexer.healthCheck()
      expect(health.status).toBe('unhealthy')
      expect(health.stellarHealthy).toBe(false)
    })
  })

  describe('getStatistics', () => {
    it('should return statistics', async () => {
      const stats = await indexer.getStatistics()
      expect(stats).toHaveProperty('contracts')
      expect(stats).toHaveProperty('events')
      expect(stats).toHaveProperty('transactions')
      expect(stats).toHaveProperty('health')
    })
  })

  describe('stop', () => {
    it('should stop the indexer and close database', async () => {
      await indexer.stop()
      expect(mockDb.close).toHaveBeenCalled()
    })
  })
})
