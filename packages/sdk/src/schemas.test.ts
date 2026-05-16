import { describe, it, expect } from 'vitest'
import {
  isContract,
  isTransaction,
  isEvent,
  isPaginatedResponse,
  isErrorResponse,
  type Contract,
  type Transaction,
  type Event,
} from './types'

describe('Type Guards', () => {
  describe('isContract', () => {
    it('should return true for valid contract', () => {
      const validContract: Contract = {
        id: 1,
        contract_id: 'CA3D5KRYM6CB7OWQ6TWY7Y2EFAKMNSQJUJ5GLK45EEDB7XCENZJQ',
        first_ledger: 1000,
        last_ledger: 2000,
        total_events: 150,
        total_transactions: 75,
        active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
      expect(isContract(validContract)).toBe(true)
    })

    it('should return false for invalid contract', () => {
      expect(isContract({ contractId: 'invalid' })).toBe(false)
      expect(isContract(null)).toBe(false)
      expect(isContract(undefined)).toBe(false)
    })
  })

  describe('isTransaction', () => {
    it('should return true for valid transaction', () => {
      const validTransaction: Transaction = {
        hash: 'abc123...',
        ledger: 1500,
        source_account: 'GD...',
        fee: 100,
        status: 'SUCCESS',
        operations: [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
      expect(isTransaction(validTransaction)).toBe(true)
    })

    it('should return false for invalid transaction', () => {
      expect(isTransaction({ hash: 'invalid' })).toBe(false)
      expect(isTransaction(null)).toBe(false)
    })
  })

  describe('isEvent', () => {
    it('should return true for valid event', () => {
      const validEvent: Event = {
        id: 'event-123',
        contract_id: 'CA3D5KRYM6CB7OWQ6TWY7Y2EFAKMNSQJUJ5GLK45EEDB7XCENZJQ',
        ledger: 1500,
        timestamp: new Date().toISOString(),
        event_type: 'contract_invocation',
        topics: ['topic1', 'topic2'],
        data: { key: 'value' },
        transaction_hash: 'abc123...',
      }
      expect(isEvent(validEvent)).toBe(true)
    })

    it('should return false for invalid event', () => {
      expect(isEvent({ id: 'invalid' })).toBe(false)
      expect(isEvent(null)).toBe(false)
    })
  })

  describe('isPaginatedResponse', () => {
    it('should return true for valid paginated response', () => {
      const validResponse = {
        data: [],
        meta: {
          page: 1,
          limit: 10,
          total: 0,
          hasMore: false,
        },
      }
      expect(isPaginatedResponse(validResponse)).toBe(true)
    })

    it('should return false for invalid paginated response', () => {
      expect(isPaginatedResponse({ data: [] })).toBe(false)
      expect(isPaginatedResponse(null)).toBe(false)
    })
  })

  describe('isErrorResponse', () => {
    it('should return true for valid error response', () => {
      const validError = {
        error: 'Not found',
        code: 404,
      }
      expect(isErrorResponse(validError)).toBe(true)
    })

    it('should return false for invalid error response', () => {
      expect(isErrorResponse({ error: 'test' })).toBe(false)
      expect(isErrorResponse(null)).toBe(false)
    })
  })
})
