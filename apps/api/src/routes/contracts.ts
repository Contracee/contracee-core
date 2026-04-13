import { Router, Request, Response } from 'express'
import { Database, createDatabaseFromEnv } from '@contrace/indexer'
import { ContractModel, EventModel, TransactionModel } from '@contrace/indexer'
import { asyncHandler, createNotFoundError } from '../middleware/error-handler'
import { validateContractId, validatePagination, validateLedgerRange } from '../middleware/validate'

const router = Router()

// Initialize database connection and models
const db = createDatabaseFromEnv()
const contractModel = new ContractModel(db)
const eventModel = new EventModel(db)
const transactionModel = new TransactionModel(db)

// GET /api/v1/contracts - List all indexed contracts (paginated)
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, offset } = validatePagination(req.query)
  const { active, orderBy, orderDirection } = req.query as {
    active?: string
    orderBy?: 'first_ledger' | 'last_ledger' | 'total_events' | 'total_transactions'
    orderDirection?: 'ASC' | 'DESC'
  }

  const contracts = await contractModel.findAll({
    limit,
    offset,
    active: active === 'true' ? true : active === 'false' ? false : undefined,
    orderBy,
    orderDirection,
  })

  const totalCount = await contractModel.getContractCount(
    active === 'true' ? true : active === 'false' ? false : undefined
  )

  res.json({
    data: contracts,
    meta: {
      page,
      limit,
      total: totalCount,
      hasMore: offset + limit < totalCount,
    },
  })
}))

// GET /api/v1/contracts/:contractId - Single contract detail + metadata
router.get('/:contractId', asyncHandler(async (req: Request, res: Response) => {
  const { contractId } = req.params
  validateContractId(contractId)

  const contract = await contractModel.findByContractId(contractId)
  if (!contract) {
    throw createNotFoundError('Contract')
  }

  // Get additional metadata
  const [latestEvent, eventCount, transactionCount] = await Promise.all([
    eventModel.getLatestEventForContract(contractId),
    eventModel.getEventCount(contractId),
    transactionModel.getTransactionCount(),
  ])

  const contractWithMetadata = {
    ...contract,
    latestEvent,
    totalEvents: eventCount,
    totalTransactions: transactionCount,
  }

  res.json({
    data: contractWithMetadata,
    meta: {},
  })
}))

// GET /api/v1/contracts/:contractId/events - Paginated events for a contract
router.get('/:contractId/events', asyncHandler(async (req: Request, res: Response) => {
  const { contractId } = req.params
  validateContractId(contractId)

  const { page, limit, offset } = validatePagination(req.query)
  const { fromLedger, toLedger } = validateLedgerRange(req.query)
  const { eventTypes } = req.query as { eventTypes?: string }

  // Parse event types if provided
  const parsedEventTypes = eventTypes ? eventTypes.split(',').map(type => type.trim()) : undefined

  const events = await eventModel.findByContractId(contractId, {
    limit,
    offset,
    fromLedger,
    toLedger,
    eventTypes: parsedEventTypes,
  })

  const totalCount = await eventModel.getEventCount(contractId, {
    fromLedger,
    toLedger,
    eventTypes: parsedEventTypes,
  })

  res.json({
    data: events,
    meta: {
      page,
      limit,
      total: totalCount,
      hasMore: offset + limit < totalCount,
      filters: {
        contractId,
        fromLedger,
        toLedger,
        eventTypes: parsedEventTypes,
      },
    },
  })
}))

// GET /api/v1/contracts/:contractId/transactions - Paginated transactions for a contract
router.get('/:contractId/transactions', asyncHandler(async (req: Request, res: Response) => {
  const { contractId } = req.params
  validateContractId(contractId)

  const { page, limit, offset } = validatePagination(req.query)
  const { fromLedger, toLedger, status } = req.query as {
    fromLedger?: string
    toLedger?: string
    status?: 'SUCCESS' | 'FAILED'
  }

  // Validate ledger range
  const ledgerRange = validateLedgerRange(req.query)

  // Get transactions that involve this contract
  // This requires getting events for the contract and then fetching the corresponding transactions
  const events = await eventModel.findByContractId(contractId, {
    limit: limit * 2, // Get more events to ensure we have enough transactions
    fromLedger: ledgerRange.fromLedger,
    toLedger: ledgerRange.toLedger,
  })

  // Get unique transaction hashes from events
  const transactionHashes = [...new Set(events.map(event => event.transaction_hash))]

  // Fetch transaction details
  const transactions = []
  for (const hash of transactionHashes.slice(offset, offset + limit)) {
    const transaction = await transactionModel.findByHash(hash)
    if (transaction) {
      // Filter by status if specified
      if (!status || transaction.status === status) {
        transactions.push(transaction)
      }
    }
  }

  // Get total count
  const totalCount = transactionHashes.length

  res.json({
    data: transactions,
    meta: {
      page,
      limit,
      total: totalCount,
      hasMore: offset + limit < totalCount,
      filters: {
        contractId,
        fromLedger: ledgerRange.fromLedger,
        toLedger: ledgerRange.toLedger,
        status,
      },
    },
  })
}))

// GET /api/v1/contracts/:contractId/state - Current state key/value pairs
router.get('/:contractId/state', asyncHandler(async (req: Request, res: Response) => {
  const { contractId } = req.params
  validateContractId(contractId)

  const { key } = req.query as { key?: string }
  const { page, limit, offset } = validatePagination(req.query)

  const contractState = await contractModel.getContractState(contractId, key)

  // If key is specified, return single state entry
  if (key) {
    if (contractState.length === 0) {
      throw createNotFoundError('Contract state key')
    }

    res.json({
      data: contractState[0],
      meta: {},
    })
    return
  }

  // Paginate state entries if no specific key
  const paginatedState = contractState.slice(offset, offset + limit)
  const totalCount = contractState.length

  res.json({
    data: paginatedState,
    meta: {
      page,
      limit,
      total: totalCount,
      hasMore: offset + limit < totalCount,
      filters: {
        contractId,
        key,
      },
    },
  })
}))

// GET /api/v1/contracts/:contractId/statistics - Contract statistics
router.get('/:contractId/statistics', asyncHandler(async (req: Request, res: Response) => {
  const { contractId } = req.params
  validateContractId(contractId)

  const contract = await contractModel.findByContractId(contractId)
  if (!contract) {
    throw createNotFoundError('Contract')
  }

  const [eventStats, transactionStats] = await Promise.all([
    eventModel.getEventStatistics(contractId),
    transactionModel.getTransactionStatistics(),
  ])

  const statistics = {
    contract: {
      contractId: contract.contract_id,
      firstLedger: contract.first_ledger,
      lastLedger: contract.last_ledger,
      totalEvents: contract.total_events,
      totalTransactions: contract.total_transactions,
      active: contract.active,
      createdAt: contract.created_at,
      updatedAt: contract.updated_at,
    },
    events: eventStats,
    transactions: {
      ...transactionStats,
      // Filter transaction stats to only include those related to this contract
      // This would require more complex querying in a real implementation
    },
  }

  res.json({
    data: statistics,
    meta: {},
  })
}))

// GET /api/v1/contracts/:contractId/activity - Contract activity timeline
router.get('/:contractId/activity', asyncHandler(async (req: Request, res: Response) => {
  const { contractId } = req.params
  validateContractId(contractId)

  const { page, limit, offset } = validatePagination(req.query)
  const { fromLedger, toLedger } = validateLedgerRange(req.query)

  // Get events and transactions for the contract
  const events = await eventModel.findByContractId(contractId, {
    limit: limit * 2,
    fromLedger,
    toLedger,
  })

  // Get transaction hashes from events
  const transactionHashes = [...new Set(events.map(event => event.transaction_hash))]
  
  // Fetch transactions
  const transactions = []
  for (const hash of transactionHashes) {
    const transaction = await transactionModel.findByHash(hash)
    if (transaction) {
      transactions.push(transaction)
    }
  }

  // Combine and sort by timestamp
  const activity = [
    ...events.map(event => ({
      type: 'event',
      timestamp: event.timestamp,
      data: event,
    })),
    ...transactions.map(transaction => ({
      type: 'transaction',
      timestamp: transaction.timestamp,
      data: transaction,
    })),
  ].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())

  // Paginate
  const paginatedActivity = activity.slice(offset, offset + limit)
  const totalCount = activity.length

  res.json({
    data: paginatedActivity,
    meta: {
      page,
      limit,
      total: totalCount,
      hasMore: offset + limit < totalCount,
      filters: {
        contractId,
        fromLedger,
        toLedger,
      },
    },
  })
}))

export default router
