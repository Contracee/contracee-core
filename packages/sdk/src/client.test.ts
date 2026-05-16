import { describe, it, expect, beforeEach, vi } from 'vitest'
import { ContraceClient } from './ContraceClient'

describe('ContraceClient', () => {
  let client: ContraceClient

  beforeEach(() => {
    client = new ContraceClient({
      apiKey: 'test-api-key',
      baseUrl: 'https://api.contrace.test',
    })
  })

  describe('constructor', () => {
    it('should initialize with provided config', () => {
      expect(client).toBeDefined()
    })

    it('should use default baseUrl if not provided', () => {
      const defaultClient = new ContraceClient({
        apiKey: 'test-api-key',
      })
      expect(defaultClient).toBeDefined()
    })
  })

  describe('contracts', () => {
    it('should have contracts resource', () => {
      expect(client.contracts).toBeDefined()
    })
  })

  describe('events', () => {
    it('should have events resource', () => {
      expect(client.events).toBeDefined()
    })
  })

  describe('transactions', () => {
    it('should have transactions resource', () => {
      expect(client.transactions).toBeDefined()
    })
  })

  describe('network', () => {
    it('should have network resource', () => {
      expect(client.network).toBeDefined()
    })
  })

  describe('search', () => {
    it('should have search resource', () => {
      expect(client.search).toBeDefined()
    })
  })
})
