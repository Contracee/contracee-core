import { Router, Request, Response } from 'express'
import { Database, createDatabaseFromEnv } from '@contrace/indexer'
import { ContractModel, EventModel, TransactionModel } from '@contrace/indexer'
import { asyncHandler } from '../middleware/error-handler'

const router = Router()

// Initialize database connection and models
const db = createDatabaseFromEnv()
const contractModel = new ContractModel(db)
const eventModel = new EventModel(db)
const transactionModel = new TransactionModel(db)

// GET /api/v1/network/stats - Total contracts, events, transactions indexed, latest ledger
router.get('/stats', asyncHandler(async (req: Request, res: Response) => {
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

  // Get statistics from all models
  const [contractStats, eventStats, transactionStats] = await Promise.all([
    contractModel.getContractStatistics(),
    eventModel.getEventStatistics(undefined, timeRangeFilter),
    transactionModel.getTransactionStatistics(timeRangeFilter),
  ])

  // Get latest ledger information
  const [latestTransaction, latestEvent] = await Promise.all([
    transactionModel.getLatestTransaction(),
    eventModel.getLatestEventForContract('any'),
  ])

  const latestLedger = Math.max(
    latestTransaction?.ledger || 0,
    latestEvent?.ledger || 0
  )

  const networkStats = {
    overview: {
      totalContracts: contractStats.totalContracts,
      activeContracts: contractStats.activeContracts,
      totalEvents: contractStats.totalEvents,
      totalTransactions: contractStats.totalTransactions,
      totalStateEntries: contractStats.totalStateEntries,
      latestLedger,
      timeRange: timeRange || 'all',
    },
    contracts: contractStats,
    events: eventStats,
    transactions: transactionStats,
    latestActivity: {
      latestTransaction,
      latestEvent,
    },
  }

  res.json({
    data: networkStats,
    meta: {
      timeRange: timeRange || 'all',
      generatedAt: new Date().toISOString(),
    },
  })
}))

// GET /api/v1/network/health - Network health status
router.get('/health', asyncHandler(async (req: Request, res: Response) => {
  // Check database health
  const dbHealthy = await db.healthCheck()

  // Get recent activity to assess health
  const [recentContracts, recentEvents, recentTransactions] = await Promise.all([
    contractModel.getRecentlyActiveContracts(5),
    eventModel.findByLedgerRange(0, 10).then(events => events.slice(0, 10)),
    transactionModel.getLatestTransaction(),
  ])

  const now = new Date()
  const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000)

  // Check if we have recent activity
  const hasRecentActivity = recentEvents.some(event => 
    new Date(event.timestamp) > fiveMinutesAgo
  ) || (recentTransactions && new Date(recentTransactions.created_at) > fiveMinutesAgo)

  const health = {
    status: dbHealthy && hasRecentActivity ? 'healthy' : 'unhealthy',
    database: {
      healthy: dbHealthy,
      connectionPool: db.getPoolStats(),
    },
    indexing: {
      isActive: hasRecentActivity,
      lastActivity: recentTransactions?.created_at || recentEvents[0]?.timestamp || null,
      recentEventCount: recentEvents.length,
      recentContractCount: recentContracts.length,
    },
    latestLedger: recentTransactions?.ledger || recentEvents[0]?.ledger || 0,
    timestamp: now.toISOString(),
  }

  const statusCode = health.status === 'healthy' ? 200 : 503
  res.status(statusCode).json({
    data: health,
    meta: {},
  })
}))

// GET /api/v1/network/activity - Recent network activity
router.get('/activity', asyncHandler(async (req: Request, res: Response) => {
  const { limit = 50, type } = req.query as { limit?: string; type?: 'contracts' | 'events' | 'transactions' | 'all' }
  const parsedLimit = Math.min(parseInt(limit as string) || 50, 100)

  let activity: any[] = []

  if (type === 'all' || type === 'contracts') {
    const recentContracts = await contractModel.getRecentlyActiveContracts(parsedLimit)
    activity = activity.concat(
      recentContracts.map(contract => ({
        type: 'contract',
        timestamp: contract.updated_at,
        data: contract,
      }))
    )
  }

  if (type === 'all' || type === 'events') {
    const recentEvents = await eventModel.findByLedgerRange(0, Number.MAX_SAFE_INTEGER)
    const latestEvents = recentEvents
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, parsedLimit)
    
    activity = activity.concat(
      latestEvents.map(event => ({
        type: 'event',
        timestamp: event.timestamp,
        data: event,
      }))
    )
  }

  if (type === 'all' || type === 'transactions') {
    const latestTransaction = await transactionModel.getLatestTransaction()
    if (latestTransaction) {
      activity.push({
        type: 'transaction',
        timestamp: latestTransaction.created_at,
        data: latestTransaction,
      })
    }
  }

  // Sort all activity by timestamp (most recent first)
  activity.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

  // Apply limit
  activity = activity.slice(0, parsedLimit)

  res.json({
    data: activity,
    meta: {
      limit: parsedLimit,
      type: type || 'all',
      total: activity.length,
    },
  })
}))

// GET /api/v1/network/top - Top contracts, accounts, etc.
router.get('/top', asyncHandler(async (req: Request, res: Response) => {
  const { category, limit = 10 } = req.query as { category?: string; limit?: string }
  const parsedLimit = Math.min(parseInt(limit as string) || 10, 50)

  let data: any = {}

  switch (category) {
    case 'contracts':
      data.topContracts = await contractModel.getMostActiveContracts(parsedLimit)
      break
    
    case 'accounts':
      data.topAccounts = await transactionModel.getTopAccountsByTransactionCount(parsedLimit)
      break
    
    case 'events':
      const eventStats = await eventModel.getEventStatistics()
      data.topEventTypes = eventStats.eventTypes.slice(0, parsedLimit)
      break
    
    default:
      // Get all top data
      const [topContracts, topAccounts, eventStats] = await Promise.all([
        contractModel.getMostActiveContracts(parsedLimit),
        transactionModel.getTopAccountsByTransactionCount(parsedLimit),
        eventModel.getEventStatistics(),
      ])

      data = {
        topContracts,
        topAccounts,
        topEventTypes: eventStats.eventTypes.slice(0, parsedLimit),
      }
  }

  res.json({
    data,
    meta: {
      category: category || 'all',
      limit: parsedLimit,
    },
  })
}))

// GET /api/v1/network/timeline - Network activity timeline
router.get('/timeline', asyncHandler(async (req: Request, res: Response) => {
  const { period = 'hour', limit = 24 } = req.query as { period?: 'minute' | 'hour' | 'day'; limit?: string }
  const parsedLimit = Math.min(parseInt(limit as string) || 24, 168) // Max 7 days for hourly, 168 days for daily

  let timelineData: any[] = []

  if (period === 'hour') {
    // Get hourly activity for the last 24 hours
    const now = new Date()
    for (let i = 0; i < parsedLimit; i++) {
      const hourStart = new Date(now.getTime() - (i + 1) * 60 * 60 * 1000)
      const hourEnd = new Date(now.getTime() - i * 60 * 60 * 1000)
      
      const [eventCount, transactionCount] = await Promise.all([
        eventModel.getEventCount(undefined, { from: hourStart, to: hourEnd }),
        transactionModel.getTransactionCount({ 
          // This would need to be implemented in TransactionModel
          // For now, we'll use a placeholder
        }),
      ])

      timelineData.push({
        timestamp: hourStart.toISOString(),
        period: 'hour',
        events: eventCount,
        transactions: 0, // Placeholder
        contracts: 0, // This would require additional queries
      })
    }
  } else if (period === 'day') {
    // Get daily activity
    const now = new Date()
    for (let i = 0; i < parsedLimit; i++) {
      const dayStart = new Date(now.getTime() - (i + 1) * 24 * 60 * 60 * 1000)
      const dayEnd = new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
      
      const eventCount = await eventModel.getEventCount(undefined, { from: dayStart, to: dayEnd })

      timelineData.push({
        timestamp: dayStart.toISOString(),
        period: 'day',
        events: eventCount,
        transactions: 0, // Placeholder
        contracts: 0, // Placeholder
      })
    }
  }

  // Sort by timestamp (oldest first)
  timelineData.reverse()

  res.json({
    data: timelineData,
    meta: {
      period,
      limit: parsedLimit,
      total: timelineData.length,
    },
  })
}))

// GET /api/v1/network/metrics - Detailed network metrics
router.get('/metrics', asyncHandler(async (req: Request, res: Response) => {
  const { detailed = 'false' } = req.query
  const includeDetailed = detailed === 'true'

  // Get basic metrics
  const [contractStats, eventStats, transactionStats] = await Promise.all([
    contractModel.getContractStatistics(),
    eventModel.getEventStatistics(),
    transactionModel.getTransactionStatistics(),
  ])

  const metrics = {
    basic: {
      totalContracts: contractStats.totalContracts,
      activeContracts: contractStats.activeContracts,
      totalEvents: contractStats.totalEvents,
      totalTransactions: contractStats.totalTransactions,
      totalStateEntries: contractStats.totalStateEntries,
    },
    performance: {
      averageEventsPerContract: contractStats.totalContracts > 0 ? 
        Math.round(contractStats.totalEvents / contractStats.totalContracts) : 0,
      averageTransactionsPerContract: contractStats.totalContracts > 0 ? 
        Math.round(contractStats.totalTransactions / contractStats.totalContracts) : 0,
      averageFee: transactionStats.averageFee,
      successRate: transactionStats.totalTransactions > 0 ? 
        Math.round((transactionStats.successfulTransactions / transactionStats.totalTransactions) * 100) : 0,
    },
    distribution: {
      eventTypes: eventStats.eventTypes.length,
      uniqueAccounts: transactionStats.uniqueAccounts,
    },
  }

  if (includeDetailed) {
    // Add detailed breakdowns
    metrics.detailed = {
      contractStats,
      eventStats,
      transactionStats,
    }
  }

  res.json({
    data: metrics,
    meta: {
      detailed: includeDetailed,
      generatedAt: new Date().toISOString(),
    },
  })
}))

export default router
