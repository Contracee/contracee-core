import { Router, Request, Response } from 'express'
import { Database, createDatabaseFromEnv } from '@contrace/indexer'
import { TransactionModel, EventModel } from '@contrace/indexer'
import { asyncHandler, createNotFoundError } from '../middleware/error-handler'
import { validateTransactionHash, validatePagination, validateLedgerRange } from '../middleware/validate'

const router = Router()

// Initialize database connection and models
const db = createDatabaseFromEnv()
const transactionModel = new TransactionModel(db)
const eventModel = new EventModel(db)

// GET /api/v1/transactions/:hash - Single transaction detail
router.get('/:hash', asyncHandler(async (req: Request, res: Response) => {
  const { hash } = req.params
  validateTransactionHash(hash)

  const transaction = await transactionModel.findByHash(hash)
  if (!transaction) {
    throw createNotFoundError('Transaction')
  }

  // Get related events for this transaction
  const events = await eventModel.findByTransactionHash(hash)

  const transactionWithEvents = {
    ...transaction,
    events,
    eventCount: events.length,
  }

  res.json({
    data: transactionWithEvents,
    meta: {},
  })
}))

// GET /api/v1/transactions - List transactions (paginated, filterable)
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, offset } = validatePagination(req.query)
  const { fromLedger, toLedger, status, sourceAccount } = req.query as {
    fromLedger?: string
    toLedger?: string
    status?: 'SUCCESS' | 'FAILED'
    sourceAccount?: string
  }

  // Validate ledger range
  const ledgerRange = validateLedgerRange(req.query)

  // Validate status if provided
  if (status && !['SUCCESS', 'FAILED'].includes(status)) {
    throw new Error('Status must be either "SUCCESS" or "FAILED"')
  }

  // Get transactions with filters
  let transactions
  if (sourceAccount) {
    transactions = await transactionModel.findBySourceAccount(sourceAccount, {
      limit,
      offset,
      fromLedger: ledgerRange.fromLedger,
      toLedger: ledgerRange.toLedger,
      status,
    })
  } else {
    // For now, we'll get transactions by ledger range
    // In a more complete implementation, we'd add more filtering options
    transactions = await transactionModel.findByLedgerRange(
      ledgerRange.fromLedger || 0,
      ledgerRange.toLedger || Number.MAX_SAFE_INTEGER
    )
    
    // Apply pagination manually
    transactions = transactions.slice(offset, offset + limit)
    
    // Filter by status if specified
    if (status) {
      transactions = transactions.filter(tx => tx.status === status)
    }
  }

  // Get total count
  const totalCount = await transactionModel.getTransactionCount({
    fromLedger: ledgerRange.fromLedger,
    toLedger: ledgerRange.toLedger,
    status,
    sourceAccount,
  })

  res.json({
    data: transactions,
    meta: {
      page,
      limit,
      total: totalCount,
      hasMore: offset + limit < totalCount,
      filters: {
        fromLedger: ledgerRange.fromLedger,
        toLedger: ledgerRange.toLedger,
        status,
        sourceAccount,
      },
    },
  })
}))

// GET /api/v1/transactions/latest - Latest transactions
router.get('/latest', asyncHandler(async (req: Request, res: Response) => {
  const { limit = 20 } = req.query
  const parsedLimit = Math.min(parseInt(limit as string) || 20, 100)

  const latestTransaction = await transactionModel.getLatestTransaction()
  if (!latestTransaction) {
    res.json({
      data: [],
      meta: { total: 0 },
    })
    return
  }

  // Get transactions around the latest ledger
  const fromLedger = Math.max(0, latestTransaction.ledger - 100)
  const toLedger = latestTransaction.ledger

  const transactions = await transactionModel.findByLedgerRange(fromLedger, toLedger)
  
  // Sort by ledger descending and take the latest
  const latestTransactions = transactions
    .sort((a, b) => b.ledger - a.ledger)
    .slice(0, parsedLimit)

  res.json({
    data: latestTransactions,
    meta: {
      limit: parsedLimit,
      total: latestTransactions.length,
      latestLedger: latestTransaction.ledger,
    },
  })
}))

// GET /api/v1/transactions/ledger/:ledger - Transactions in a specific ledger
router.get('/ledger/:ledger', asyncHandler(async (req: Request, res: Response) => {
  const { ledger } = req.params
  const ledgerNum = parseInt(ledger)

  if (isNaN(ledgerNum) || ledgerNum < 0) {
    throw new Error('Ledger must be a non-negative integer')
  }

  const transactions = await transactionModel.findByLedger(ledgerNum)

  res.json({
    data: transactions,
    meta: {
      ledger: ledgerNum,
      total: transactions.length,
    },
  })
}))

// GET /api/v1/transactions/account/:accountId - Transactions for a specific account
router.get('/account/:accountId', asyncHandler(async (req: Request, res: Response) => {
  const { accountId } = req.params
  const { page, limit, offset } = validatePagination(req.query)
  const { fromLedger, toLedger, status } = req.query as {
    fromLedger?: string
    toLedger?: string
    status?: 'SUCCESS' | 'FAILED'
  }

  // Validate account ID format (Stellar public key)
  if (accountId.length !== 56 || !accountId.startsWith('G')) {
    throw new Error('Invalid account ID format')
  }

  // Validate ledger range
  const ledgerRange = validateLedgerRange(req.query)

  const transactions = await transactionModel.findBySourceAccount(accountId, {
    limit,
    offset,
    fromLedger: ledgerRange.fromLedger,
    toLedger: ledgerRange.toLedger,
    status,
  })

  const totalCount = await transactionModel.getTransactionCount({
    fromLedger: ledgerRange.fromLedger,
    toLedger: ledgerRange.toLedger,
    status,
    sourceAccount: accountId,
  })

  res.json({
    data: transactions,
    meta: {
      page,
      limit,
      total: totalCount,
      hasMore: offset + limit < totalCount,
      accountId,
      filters: {
        fromLedger: ledgerRange.fromLedger,
        toLedger: ledgerRange.toLedger,
        status,
      },
    },
  })
}))

// GET /api/v1/transactions/statistics - Transaction statistics
router.get('/statistics', asyncHandler(async (req: Request, res: Response) => {
  const { timeRange } = req.query as { timeRange?: string }

  let timeRangeFilter
  if (timeRange) {
    const now = new Date()
    let from: Date

    switch (timeRange) {
      case '1h':
        from = new Date(now.getTime() - 60 * 60 * 1000)
        break
      case '24h':
        from = new Date(now.getTime() - 24 * 60 * 60 * 1000)
        break
      case '7d':
        from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        break
      case '30d':
        from = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        break
      default:
        throw new Error('Invalid time range. Use: 1h, 24h, 7d, 30d')
    }

    timeRangeFilter = { from, to: now }
  }

  const statistics = await transactionModel.getTransactionStatistics(timeRangeFilter)

  // Get additional statistics
  const [latestTransaction, topAccounts] = await Promise.all([
    transactionModel.getLatestTransaction(),
    transactionModel.getTopAccountsByTransactionCount(10, timeRangeFilter),
  ])

  const enhancedStatistics = {
    ...statistics,
    latestTransaction,
    topAccounts,
    timeRange: timeRange || 'all',
  }

  res.json({
    data: enhancedStatistics,
    meta: {},
  })
}))

// GET /api/v1/transactions/:hash/events - Events for a specific transaction
router.get('/:hash/events', asyncHandler(async (req: Request, res: Response) => {
  const { hash } = req.params
  validateTransactionHash(hash)

  const { page, limit, offset } = validatePagination(req.query)

  // Verify transaction exists
  const transaction = await transactionModel.findByHash(hash)
  if (!transaction) {
    throw createNotFoundError('Transaction')
  }

  const events = await eventModel.findByTransactionHash(hash)

  // Paginate events
  const paginatedEvents = events.slice(offset, offset + limit)
  const totalCount = events.length

  res.json({
    data: paginatedEvents,
    meta: {
      page,
      limit,
      total: totalCount,
      hasMore: offset + limit < totalCount,
      transactionHash: hash,
    },
  })
}))

// GET /api/v1/transactions/failed - Failed transactions
router.get('/failed', asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, offset } = validatePagination(req.query)
  const { fromLedger, toLedger } = validateLedgerRange(req.query)

  const ledgerRange = validateLedgerRange(req.query)

  // Get failed transactions
  const totalCount = await transactionModel.getTransactionCount({
    fromLedger: ledgerRange.fromLedger,
    toLedger: ledgerRange.toLedger,
    status: 'FAILED',
  })

  // For now, we'll get all transactions and filter
  // In a more efficient implementation, we'd add a dedicated method
  const allTransactions = await transactionModel.findByLedgerRange(
    ledgerRange.fromLedger || 0,
    ledgerRange.toLedger || Number.MAX_SAFE_INTEGER
  )

  const failedTransactions = allTransactions
    .filter(tx => tx.status === 'FAILED')
    .slice(offset, offset + limit)

  res.json({
    data: failedTransactions,
    meta: {
      page,
      limit,
      total: totalCount,
      hasMore: offset + limit < totalCount,
      filters: {
        status: 'FAILED',
        fromLedger: ledgerRange.fromLedger,
        toLedger: ledgerRange.toLedger,
      },
    },
  })
}))

export default router
