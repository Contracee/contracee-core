import { Router, Request, Response } from 'express'
import { Database, createDatabaseFromEnv } from '@contrace/indexer'
import { EventModel, ContractModel } from '@contrace/indexer'
import { asyncHandler } from '../middleware/error-handler'
import { validatePagination, validateLedgerRange, validateEventFilter } from '../middleware/validate'

const router = Router()

// Initialize database connection and models
const db = createDatabaseFromEnv()
const eventModel = new EventModel(db)
const contractModel = new ContractModel(db)

// GET /api/v1/events - Global event feed (filterable by contract, type, ledger range)
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, offset } = validatePagination(req.query)
  const eventFilter = validateEventFilter(req.query)

  let events
  let totalCount

  if (eventFilter.contractId) {
    // Get events for specific contract
    events = await eventModel.findByContractId(eventFilter.contractId, {
      limit,
      offset,
      fromLedger: eventFilter.fromLedger,
      toLedger: eventFilter.toLedger,
      eventTypes: eventFilter.eventTypes,
    })

    totalCount = await eventModel.getEventCount(eventFilter.contractId, {
      fromLedger: eventFilter.fromLedger,
      toLedger: eventFilter.toLedger,
      eventTypes: eventFilter.eventTypes,
    })
  } else {
    // Get global events
    events = await eventModel.findByLedgerRange(
      eventFilter.fromLedger || 0,
      eventFilter.toLedger || Number.MAX_SAFE_INTEGER
    )
    
    // Apply filters
    if (eventFilter.eventTypes && eventFilter.eventTypes.length > 0) {
      events = events.filter(event => 
        eventFilter.eventTypes!.includes(event.event_type)
      )
    }

    // Apply pagination
    totalCount = events.length
    events = events.slice(offset, offset + limit)
  }

  res.json({
    data: events,
    meta: {
      page,
      limit,
      total: totalCount,
      hasMore: offset + limit < totalCount,
      filters: eventFilter,
    },
  })
}))

// GET /api/v1/events/latest - Latest events
router.get('/latest', asyncHandler(async (req: Request, res: Response) => {
  const { limit = 20, contractId } = req.query
  const parsedLimit = Math.min(parseInt(limit as string) || 20, 100)

  let events

  if (contractId) {
    events = await eventModel.findByContractId(contractId as string, {
      limit: parsedLimit,
    })
  } else {
    // Get latest events from the most recent ledgers
    const latestTransaction = await eventModel.getLatestEventForContract('any')
    if (!latestTransaction) {
      events = []
    } else {
      const fromLedger = Math.max(0, latestTransaction.ledger - 100)
      events = await eventModel.findByLedgerRange(fromLedger, latestTransaction.ledger)
      events = events.slice(0, parsedLimit)
    }
  }

  res.json({
    data: events,
    meta: {
      limit: parsedLimit,
      total: events.length,
      contractId: contractId || null,
    },
  })
}))

// GET /api/v1/events/ledger/:ledger - Events in a specific ledger
router.get('/ledger/:ledger', asyncHandler(async (req: Request, res: Response) => {
  const { ledger } = req.params
  const ledgerNum = parseInt(ledger)

  if (isNaN(ledgerNum) || ledgerNum < 0) {
    throw new Error('Ledger must be a non-negative integer')
  }

  const events = await eventModel.findByLedgerRange(ledgerNum, ledgerNum)

  res.json({
    data: events,
    meta: {
      ledger: ledgerNum,
      total: events.length,
    },
  })
}))

// GET /api/v1/events/contract/:contractId - Events for a specific contract (alias for contracts/:contractId/events)
router.get('/contract/:contractId', asyncHandler(async (req: Request, res: Response) => {
  const { contractId } = req.params
  const { page, limit, offset } = validatePagination(req.query)
  const { fromLedger, toLedger, eventTypes } = req.query as {
    fromLedger?: string
    toLedger?: string
    eventTypes?: string
  }

  // Validate contract ID format
  if (contractId.length !== 56) {
    throw new Error('Invalid contract ID format')
  }

  // Parse event types if provided
  const parsedEventTypes = eventTypes ? eventTypes.split(',').map(type => type.trim()) : undefined

  const events = await eventModel.findByContractId(contractId, {
    limit,
    offset,
    fromLedger: fromLedger ? parseInt(fromLedger) : undefined,
    toLedger: toLedger ? parseInt(toLedger) : undefined,
    eventTypes: parsedEventTypes,
  })

  const totalCount = await eventModel.getEventCount(contractId, {
    fromLedger: fromLedger ? parseInt(fromLedger) : undefined,
    toLedger: toLedger ? parseInt(toLedger) : undefined,
    eventTypes: parsedEventTypes,
  })

  res.json({
    data: events,
    meta: {
      page,
      limit,
      total: totalCount,
      hasMore: offset + limit < totalCount,
      contractId,
      filters: {
        fromLedger: fromLedger ? parseInt(fromLedger) : undefined,
        toLedger: toLedger ? parseInt(toLedger) : undefined,
        eventTypes: parsedEventTypes,
      },
    },
  })
}))

// GET /api/v1/events/types - Available event types
router.get('/types', asyncHandler(async (req: Request, res: Response) => {
  const { contractId } = req.query

  let eventTypes
  if (contractId) {
    eventTypes = await eventModel.getEventTypes(contractId as string)
  } else {
    eventTypes = await eventModel.getEventTypes()
  }

  res.json({
    data: eventTypes,
    meta: {
      total: eventTypes.length,
      contractId: contractId || null,
    },
  })
}))

// GET /api/v1/events/statistics - Event statistics
router.get('/statistics', asyncHandler(async (req: Request, res: Response) => {
  const { contractId, timeRange } = req.query as { contractId?: string; timeRange?: string }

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

  const statistics = await eventModel.getEventStatistics(contractId, timeRangeFilter)

  res.json({
    data: statistics,
    meta: {
      contractId: contractId || null,
      timeRange: timeRange || 'all',
    },
  })
}))

// GET /api/v1/events/search - Search events by content
router.get('/search', asyncHandler(async (req: Request, res: Response) => {
  const { q, page, limit, offset } = req.query as { q: string; page?: string; limit?: string; offset?: string }
  
  if (!q || typeof q !== 'string' || q.trim().length === 0) {
    throw new Error('Search query (q) is required')
  }

  const pagination = validatePagination(req.query)
  const searchQuery = q.trim().toLowerCase()

  // For now, we'll implement a simple search by getting all events and filtering
  // In a production system, you'd want to implement proper database search
  const allEvents = await eventModel.findByLedgerRange(0, Number.MAX_SAFE_INTEGER)
  
  // Search in event type, topics, and data
  const matchingEvents = allEvents.filter(event => {
    const searchableText = [
      event.event_type,
      ...event.topics,
      JSON.stringify(event.data),
      event.transaction_hash,
    ].join(' ').toLowerCase()
    
    return searchableText.includes(searchQuery)
  })

  // Apply pagination
  const totalCount = matchingEvents.length
  const paginatedEvents = matchingEvents.slice(pagination.offset, pagination.offset + pagination.limit)

  res.json({
    data: paginatedEvents,
    meta: {
      page: pagination.page,
      limit: pagination.limit,
      total: totalCount,
      hasMore: pagination.offset + pagination.limit < totalCount,
      searchQuery,
    },
  })
}))

// GET /api/v1/events/contract/:contractId/timeline - Event timeline for a contract
router.get('/contract/:contractId/timeline', asyncHandler(async (req: Request, res: Response) => {
  const { contractId } = req.params
  const { page, limit, offset } = validatePagination(req.query)
  const { fromLedger, toLedger, groupBy } = req.query as {
    fromLedger?: string
    toLedger?: string
    groupBy?: 'hour' | 'day' | 'ledger'
  }

  // Validate contract ID format
  if (contractId.length !== 56) {
    throw new Error('Invalid contract ID format')
  }

  const events = await eventModel.findByContractId(contractId, {
    limit: 1000, // Get more events for timeline
    fromLedger: fromLedger ? parseInt(fromLedger) : undefined,
    toLedger: toLedger ? parseInt(toLedger) : undefined,
  })

  let timelineData

  if (groupBy === 'hour') {
    // Group events by hour
    const grouped = events.reduce((acc: any, event) => {
      const hour = new Date(event.timestamp).toISOString().slice(0, 13) // YYYY-MM-DDTHH
      if (!acc[hour]) {
        acc[hour] = { hour, count: 0, events: [] }
      }
      acc[hour].count++
      acc[hour].events.push(event)
      return acc
    }, {})
    
    timelineData = Object.values(grouped).sort((a: any, b: any) => b.hour.localeCompare(a.hour))
  } else if (groupBy === 'day') {
    // Group events by day
    const grouped = events.reduce((acc: any, event) => {
      const day = new Date(event.timestamp).toISOString().slice(0, 10) // YYYY-MM-DD
      if (!acc[day]) {
        acc[day] = { day, count: 0, events: [] }
      }
      acc[day].count++
      acc[day].events.push(event)
      return acc
    }, {})
    
    timelineData = Object.values(grouped).sort((a: any, b: any) => b.day.localeCompare(a.day))
  } else {
    // Default: group by ledger
    const grouped = events.reduce((acc: any, event) => {
      const ledger = event.ledger
      if (!acc[ledger]) {
        acc[ledger] = { ledger, count: 0, events: [], timestamp: event.timestamp }
      }
      acc[ledger].count++
      acc[ledger].events.push(event)
      return acc
    }, {})
    
    timelineData = Object.values(grouped).sort((a: any, b: any) => b.ledger - a.ledger)
  }

  // Apply pagination to timeline data
  const totalCount = timelineData.length
  const paginatedTimeline = timelineData.slice(offset, offset + limit)

  res.json({
    data: paginatedTimeline,
    meta: {
      page,
      limit,
      total: totalCount,
      hasMore: offset + limit < totalCount,
      contractId,
      groupBy: groupBy || 'ledger',
      filters: {
        fromLedger: fromLedger ? parseInt(fromLedger) : undefined,
        toLedger: toLedger ? parseInt(toLedger) : undefined,
      },
    },
  })
}))

export default router
