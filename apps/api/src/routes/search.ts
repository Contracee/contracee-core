import { Router, Request, Response } from 'express'
import { Database, createDatabaseFromEnv } from '@contrace/indexer'
import { ContractModel, EventModel, TransactionModel } from '@contrace/indexer'
import { asyncHandler, createNotFoundError } from '../middleware/error-handler'
import { validateSearch, validatePagination } from '../middleware/validate'

const router = Router()

// Initialize database connection and models
const db = createDatabaseFromEnv()
const contractModel = new ContractModel(db)
const eventModel = new EventModel(db)
const transactionModel = new TransactionModel(db)

// GET /api/v1/search?q= - Search by contract ID, tx hash, or account
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const searchQuery = validateSearch(req.query)
  const { query, type, limit, offset } = searchQuery

  let results: any[] = []

  // Search contracts
  if (!type || type === 'contract') {
    const contracts = await contractModel.findAll({ limit, offset })
    const matchingContracts = contracts.filter(contract => 
      contract.contract_id.toLowerCase().includes(query.toLowerCase())
    )
    
    results = results.concat(
      matchingContracts.map(contract => ({
        type: 'contract',
        relevance: calculateRelevance(query, contract.contract_id),
        data: contract,
      }))
    )
  }

  // Search transactions
  if (!type || type === 'transaction') {
    // Get transactions and search by hash
    const transactions = await transactionModel.findByLedgerRange(0, Number.MAX_SAFE_INTEGER)
    const matchingTransactions = transactions.filter(transaction => 
      transaction.hash.toLowerCase().includes(query.toLowerCase())
    )
    
    results = results.concat(
      matchingTransactions.map(transaction => ({
        type: 'transaction',
        relevance: calculateRelevance(query, transaction.hash),
        data: transaction,
      }))
    )
  }

  // Search accounts (source accounts in transactions)
  if (!type || type === 'account') {
    const transactions = await transactionModel.findByLedgerRange(0, Number.MAX_SAFE_INTEGER)
    const uniqueAccounts = [...new Set(transactions.map(tx => tx.source_account))]
    const matchingAccounts = uniqueAccounts.filter(account => 
      account.toLowerCase().includes(query.toLowerCase())
    )
    
    // Get account statistics
    for (const account of matchingAccounts.slice(0, limit)) {
      const accountTransactions = transactions.filter(tx => tx.source_account === account)
      const accountStats = {
        account,
        transactionCount: accountTransactions.length,
        totalFees: accountTransactions.reduce((sum, tx) => sum + tx.fee, 0),
        firstTransaction: accountTransactions[0]?.created_at,
        lastTransaction: accountTransactions[accountTransactions.length - 1]?.created_at,
      }
      
      results.push({
        type: 'account',
        relevance: calculateRelevance(query, account),
        data: accountStats,
      })
    }
  }

  // Search events (by topics, data, or transaction hash)
  if (!type || type === 'event') {
    const events = await eventModel.findByLedgerRange(0, Number.MAX_SAFE_INTEGER)
    const matchingEvents = events.filter(event => {
      const searchableText = [
        event.event_type,
        ...event.topics,
        JSON.stringify(event.data),
        event.transaction_hash,
      ].join(' ').toLowerCase()
      
      return searchableText.includes(query.toLowerCase())
    })
    
    results = results.concat(
      matchingEvents.slice(0, limit).map(event => ({
        type: 'event',
        relevance: calculateEventRelevance(query, event),
        data: event,
      }))
    )
  }

  // Sort by relevance (highest first) and apply pagination
  results.sort((a, b) => b.relevance - a.relevance)
  const totalCount = results.length
  const paginatedResults = results.slice(offset, offset + limit)

  res.json({
    data: paginatedResults,
    meta: {
      query,
      type: type || 'all',
      page: Math.floor(offset / limit) + 1,
      limit,
      total: totalCount,
      hasMore: offset + limit < totalCount,
    },
  })
}))

// GET /api/v1/search/contracts - Search contracts specifically
router.get('/contracts', asyncHandler(async (req: Request, res: Response) => {
  const { q, active, page, limit, offset } = req.query as {
    q: string
    active?: string
    page?: string
    limit?: string
    offset?: string
  }

  if (!q || typeof q !== 'string' || q.trim().length === 0) {
    throw new Error('Search query (q) is required')
  }

  const pagination = validatePagination(req.query)
  const searchQuery = q.trim()

  const contracts = await contractModel.findAll({
    limit: 1000, // Get more for searching
    active: active === 'true' ? true : active === 'false' ? false : undefined,
  })

  const matchingContracts = contracts.filter(contract => 
    contract.contract_id.toLowerCase().includes(searchQuery.toLowerCase())
  )

  // Sort by relevance
  matchingContracts.sort((a, b) => 
    calculateRelevance(searchQuery, b.contract_id) - calculateRelevance(searchQuery, a.contract_id)
  )

  // Apply pagination
  const totalCount = matchingContracts.length
  const paginatedContracts = matchingContracts.slice(pagination.offset, pagination.offset + pagination.limit)

  res.json({
    data: paginatedContracts,
    meta: {
      query: searchQuery,
      page: pagination.page,
      limit: pagination.limit,
      total: totalCount,
      hasMore: pagination.offset + pagination.limit < totalCount,
      filters: { active },
    },
  })
}))

// GET /api/v1/search/transactions - Search transactions specifically
router.get('/transactions', asyncHandler(async (req: Request, res: Response) => {
  const { q, status, page, limit, offset } = req.query as {
    q: string
    status?: 'SUCCESS' | 'FAILED'
    page?: string
    limit?: string
    offset?: string
  }

  if (!q || typeof q !== 'string' || q.trim().length === 0) {
    throw new Error('Search query (q) is required')
  }

  const pagination = validatePagination(req.query)
  const searchQuery = q.trim()

  const transactions = await transactionModel.findByLedgerRange(0, Number.MAX_SAFE_INTEGER)
  
  let matchingTransactions = transactions.filter(transaction => 
    transaction.hash.toLowerCase().includes(searchQuery.toLowerCase()) ||
    transaction.source_account.toLowerCase().includes(searchQuery.toLowerCase())
  )

  // Filter by status if specified
  if (status) {
    matchingTransactions = matchingTransactions.filter(tx => tx.status === status)
  }

  // Sort by relevance
  matchingTransactions.sort((a, b) => {
    const aRelevance = Math.max(
      calculateRelevance(searchQuery, a.hash),
      calculateRelevance(searchQuery, a.source_account)
    )
    const bRelevance = Math.max(
      calculateRelevance(searchQuery, b.hash),
      calculateRelevance(searchQuery, b.source_account)
    )
    return bRelevance - aRelevance
  })

  // Apply pagination
  const totalCount = matchingTransactions.length
  const paginatedTransactions = matchingTransactions.slice(pagination.offset, pagination.offset + pagination.limit)

  res.json({
    data: paginatedTransactions,
    meta: {
      query: searchQuery,
      page: pagination.page,
      limit: pagination.limit,
      total: totalCount,
      hasMore: pagination.offset + pagination.limit < totalCount,
      filters: { status },
    },
  })
}))

// GET /api/v1/search/events - Search events specifically
router.get('/events', asyncHandler(async (req: Request, res: Response) => {
  const { q, contractId, eventType, page, limit, offset } = req.query as {
    q: string
    contractId?: string
    eventType?: string
    page?: string
    limit?: string
    offset?: string
  }

  if (!q || typeof q !== 'string' || q.trim().length === 0) {
    throw new Error('Search query (q) is required')
  }

  const pagination = validatePagination(req.query)
  const searchQuery = q.trim()

  let events
  if (contractId) {
    events = await eventModel.findByContractId(contractId, { limit: 1000 })
  } else {
    events = await eventModel.findByLedgerRange(0, Number.MAX_SAFE_INTEGER)
  }

  let matchingEvents = events.filter(event => {
    const searchableText = [
      event.event_type,
      ...event.topics,
      JSON.stringify(event.data),
      event.transaction_hash,
    ].join(' ').toLowerCase()
    
    return searchableText.includes(searchQuery.toLowerCase())
  })

  // Filter by event type if specified
  if (eventType) {
    matchingEvents = matchingEvents.filter(event => event.event_type === eventType)
  }

  // Sort by relevance
  matchingEvents.sort((a, b) => 
    calculateEventRelevance(searchQuery, b) - calculateEventRelevance(searchQuery, a)
  )

  // Apply pagination
  const totalCount = matchingEvents.length
  const paginatedEvents = matchingEvents.slice(pagination.offset, pagination.offset + pagination.limit)

  res.json({
    data: paginatedEvents,
    meta: {
      query: searchQuery,
      page: pagination.page,
      limit: pagination.limit,
      total: totalCount,
      hasMore: pagination.offset + pagination.limit < totalCount,
      filters: { contractId, eventType },
    },
  })
}))

// GET /api/v1/search/suggestions - Get search suggestions
router.get('/suggestions', asyncHandler(async (req: Request, res: Response) => {
  const { q, type, limit = 10 } = req.query as { q: string; type?: string; limit?: string }
  
  if (!q || typeof q !== 'string' || q.trim().length === 0) {
    res.json({
      data: [],
      meta: { query: '', type: type || 'all', total: 0 },
    })
    return
  }

  const searchQuery = q.trim()
  const parsedLimit = Math.min(parseInt(limit) || 10, 20)
  let suggestions: any[] = []

  // Get contract suggestions
  if (!type || type === 'contract') {
    const contracts = await contractModel.findAll({ limit: 100 })
    const contractSuggestions = contracts
      .filter(contract => contract.contract_id.toLowerCase().includes(searchQuery.toLowerCase()))
      .slice(0, parsedLimit)
      .map(contract => ({
        type: 'contract',
        value: contract.contract_id,
        label: `Contract: ${contract.contract_id.slice(0, 8)}...${contract.contract_id.slice(-8)}`,
        metadata: {
          totalEvents: contract.total_events,
          totalTransactions: contract.total_transactions,
          active: contract.active,
        },
      }))
    
    suggestions = suggestions.concat(contractSuggestions)
  }

  // Get account suggestions
  if (!type || type === 'account') {
    const transactions = await transactionModel.findByLedgerRange(0, Number.MAX_SAFE_INTEGER)
    const uniqueAccounts = [...new Set(transactions.map(tx => tx.source_account))]
    const accountSuggestions = uniqueAccounts
      .filter(account => account.toLowerCase().includes(searchQuery.toLowerCase()))
      .slice(0, parsedLimit)
      .map(account => {
        const accountTransactions = transactions.filter(tx => tx.source_account === account)
        return {
          type: 'account',
          value: account,
          label: `Account: ${account.slice(0, 8)}...${account.slice(-8)}`,
          metadata: {
            transactionCount: accountTransactions.length,
          },
        }
      })
    
    suggestions = suggestions.concat(accountSuggestions)
  }

  // Get event type suggestions
  if (!type || type === 'event') {
    const eventTypes = await eventModel.getEventTypes()
    const eventTypeSuggestions = eventTypes
      .filter(eventType => eventType.toLowerCase().includes(searchQuery.toLowerCase()))
      .slice(0, parsedLimit)
      .map(eventType => ({
        type: 'eventType',
        value: eventType,
        label: `Event Type: ${eventType}`,
      }))
    
    suggestions = suggestions.concat(eventTypeSuggestions)
  }

  // Sort by relevance and limit
  suggestions.sort((a, b) => {
    const aRelevance = calculateRelevance(searchQuery, a.value)
    const bRelevance = calculateRelevance(searchQuery, b.value)
    return bRelevance - aRelevance
  })

  suggestions = suggestions.slice(0, parsedLimit)

  res.json({
    data: suggestions,
    meta: {
      query: searchQuery,
      type: type || 'all',
      total: suggestions.length,
    },
  })
}))

// Helper functions
function calculateRelevance(query: string, target: string): number {
  const queryLower = query.toLowerCase()
  const targetLower = target.toLowerCase()
  
  // Exact match gets highest relevance
  if (targetLower === queryLower) {
    return 100
  }
  
  // Starts with query gets high relevance
  if (targetLower.startsWith(queryLower)) {
    return 80
  }
  
  // Contains query gets medium relevance
  if (targetLower.includes(queryLower)) {
    return 60
  }
  
  // Partial match gets low relevance
  const queryChars = queryLower.split('')
  const matches = queryChars.filter(char => targetLower.includes(char)).length
  const relevance = (matches / queryChars.length) * 40
  
  return relevance
}

function calculateEventRelevance(query: string, event: any): number {
  const queryLower = query.toLowerCase()
  let maxRelevance = 0
  
  // Check event type
  const typeRelevance = calculateRelevance(query, event.event_type)
  maxRelevance = Math.max(maxRelevance, typeRelevance)
  
  // Check transaction hash
  const hashRelevance = calculateRelevance(query, event.transaction_hash)
  maxRelevance = Math.max(maxRelevance, hashRelevance)
  
  // Check topics
  for (const topic of event.topics) {
    const topicRelevance = calculateRelevance(query, topic)
    maxRelevance = Math.max(maxRelevance, topicRelevance)
  }
  
  // Check data (stringified)
  const dataString = JSON.stringify(event.data).toLowerCase()
  if (dataString.includes(queryLower)) {
    maxRelevance = Math.max(maxRelevance, 50)
  }
  
  return maxRelevance
}

export default router
