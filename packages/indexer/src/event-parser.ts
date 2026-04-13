import { ParsedEvent, ParsedTransaction, ParsedOperation } from './stellar-client'

export interface DecodedEvent {
  id: string
  contractId: string
  ledger: number
  timestamp: Date
  eventType: string
  topics: string[]
  data: any
  transactionHash: string
}

export interface DecodedTransaction {
  hash: string
  ledger: number
  sourceAccount: string
  fee: number
  status: 'SUCCESS' | 'FAILED'
  operations: DecodedOperation[]
  timestamp: Date
}

export interface DecodedOperation {
  id: string
  type: string
  sourceAccount?: string
  contractId?: string
  functionName?: string
  args?: any[]
}

export interface ContractStateChange {
  contractId: string
  key: string
  value: any
  lastUpdatedLedger: number
}

export class EventParser {
  // Parse raw XDR event data to structured JSON
  parseEvent(event: ParsedEvent): DecodedEvent {
    try {
      const eventType = this.extractEventType(event.topics)
      const decodedData = this.decodeEventData(event.data, eventType)

      return {
        id: event.id,
        contractId: event.contractId || '',
        ledger: event.ledger,
        timestamp: event.timestamp,
        eventType,
        topics: event.topics,
        data: decodedData,
        transactionHash: event.transactionHash,
      }
    } catch (error) {
      console.error(`Failed to parse event ${event.id}:`, error)
      throw error
    }
  }

  // Parse transaction operations
  parseTransaction(transaction: ParsedTransaction): DecodedTransaction {
    return {
      ...transaction,
      operations: transaction.operations.map(op => this.parseOperation(op)),
    }
  }

  // Parse individual operation
  parseOperation(operation: ParsedOperation): DecodedOperation {
    const decoded: DecodedOperation = {
      id: operation.id,
      type: operation.type,
      sourceAccount: operation.sourceAccount,
    }

    if (operation.type === 'invoke_contract_function') {
      decoded.contractId = operation.contractId
      decoded.functionName = operation.functionName
      decoded.args = operation.args ? this.decodeOperationArgs(operation.args) : []
    }

    return decoded
  }

  // Extract event type from topics
  private extractEventType(topics: string[]): string {
    if (topics.length === 0) return 'unknown'
    
    // First topic usually contains the event signature/type
    const firstTopic = topics[0]
    
    // Try to extract meaningful event type from topic
    if (firstTopic.startsWith('0x')) {
      // Remove 0x prefix and try to decode
      const hex = firstTopic.slice(2)
      const decoded = this.hexToAscii(hex)
      if (decoded && decoded.length > 0) {
        return decoded
      }
    }
    
    return firstTopic
  }

  // Decode event data based on event type
  private decodeEventData(data: string, eventType: string): any {
    try {
      // Try to parse as JSON first
      if (data.startsWith('{') || data.startsWith('[')) {
        return JSON.parse(data)
      }

      // Try to decode as hex string
      if (data.startsWith('0x')) {
        const hex = data.slice(2)
        const decoded = this.hexToAscii(hex)
        if (decoded) {
          try {
            return JSON.parse(decoded)
          } catch {
            return { raw: decoded }
          }
        }
      }

      // Return raw data if parsing fails
      return { raw: data }
    } catch (error) {
      console.error(`Failed to decode event data for ${eventType}:`, error)
      return { raw: data, error: 'Failed to decode' }
    }
  }

  // Decode operation arguments
  private decodeOperationArgs(args: any[]): any[] {
    return args.map(arg => {
      if (typeof arg === 'string') {
        // Try to decode hex strings
        if (arg.startsWith('0x')) {
          const hex = arg.slice(2)
          const decoded = this.hexToAscii(hex)
          if (decoded) {
            try {
              return JSON.parse(decoded)
            } catch {
              return decoded
            }
          }
        }
        
        // Try to parse as JSON
        try {
          return JSON.parse(arg)
        } catch {
          return arg
        }
      }
      
      return arg
    })
  }

  // Convert hex string to ASCII
  private hexToAscii(hex: string): string {
    try {
      // Remove any non-hex characters
      const cleanHex = hex.replace(/[^0-9a-fA-F]/g, '')
      
      // Ensure even length
      if (cleanHex.length % 2 !== 0) {
        return ''
      }
      
      let ascii = ''
      for (let i = 0; i < cleanHex.length; i += 2) {
        const byte = parseInt(cleanHex.substr(i, 2), 16)
        if (byte >= 32 && byte <= 126) { // Printable ASCII range
          ascii += String.fromCharCode(byte)
        } else {
          ascii += '?' // Non-printable character
        }
      }
      
      return ascii
    } catch (error) {
      console.error('Failed to convert hex to ASCII:', error)
      return ''
    }
  }

  // Parse contract state changes from events
  parseContractStateChanges(events: DecodedEvent[]): ContractStateChange[] {
    const stateChanges: ContractStateChange[] = []

    for (const event of events) {
      // Look for state change events
      if (event.eventType.includes('state_change') || event.eventType.includes('storage')) {
        try {
          const changes = this.extractStateChanges(event)
          stateChanges.push(...changes)
        } catch (error) {
          console.error(`Failed to parse state changes for event ${event.id}:`, error)
        }
      }
    }

    return stateChanges
  }

  // Extract state changes from an event
  private extractStateChanges(event: DecodedEvent): ContractStateChange[] {
    const changes: ContractStateChange[] = []

    if (event.data && typeof event.data === 'object') {
      // Look for key-value pairs in the event data
      for (const [key, value] of Object.entries(event.data)) {
        if (key !== 'raw' && key !== 'error') {
          changes.push({
            contractId: event.contractId,
            key,
            value,
            lastUpdatedLedger: event.ledger,
          })
        }
      }
    }

    return changes
  }

  // Validate and clean event data
  validateEvent(event: DecodedEvent): boolean {
    try {
      // Required fields
      if (!event.id || !event.contractId || !event.ledger || !event.timestamp) {
        return false
      }

      // Validate contract ID format (should be 56 characters for Stellar)
      if (event.contractId.length !== 56) {
        return false
      }

      // Validate ledger number
      if (event.ledger <= 0) {
        return false
      }

      // Validate timestamp
      if (isNaN(event.timestamp.getTime())) {
        return false
      }

      return true
    } catch (error) {
      console.error(`Event validation failed for ${event.id}:`, error)
      return false
    }
  }

  // Validate and clean transaction data
  validateTransaction(transaction: DecodedTransaction): boolean {
    try {
      // Required fields
      if (!transaction.hash || !transaction.ledger || !transaction.sourceAccount) {
        return false
      }

      // Validate hash format (should be 64 characters)
      if (transaction.hash.length !== 64) {
        return false
      }

      // Validate ledger number
      if (transaction.ledger <= 0) {
        return false
      }

      // Validate source account format
      if (transaction.sourceAccount.length !== 56) {
        return false
      }

      // Validate status
      if (!['SUCCESS', 'FAILED'].includes(transaction.status)) {
        return false
      }

      return true
    } catch (error) {
      console.error(`Transaction validation failed for ${transaction.hash}:`, error)
      return false
    }
  }

  // Batch process events
  batchProcessEvents(events: ParsedEvent[]): DecodedEvent[] {
    const decodedEvents: DecodedEvent[] = []

    for (const event of events) {
      try {
        const decoded = this.parseEvent(event)
        if (this.validateEvent(decoded)) {
          decodedEvents.push(decoded)
        } else {
          console.warn(`Skipping invalid event: ${event.id}`)
        }
      } catch (error) {
        console.error(`Failed to process event ${event.id}:`, error)
      }
    }

    return decodedEvents
  }

  // Batch process transactions
  batchProcessTransactions(transactions: ParsedTransaction[]): DecodedTransaction[] {
    const decodedTransactions: DecodedTransaction[] = []

    for (const transaction of transactions) {
      try {
        const decoded = this.parseTransaction(transaction)
        if (this.validateTransaction(decoded)) {
          decodedTransactions.push(decoded)
        } else {
          console.warn(`Skipping invalid transaction: ${transaction.hash}`)
        }
      } catch (error) {
        console.error(`Failed to process transaction ${transaction.hash}:`, error)
      }
    }

    return decodedTransactions
  }
}
