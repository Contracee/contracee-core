import { Router } from 'express'
import contractsRouter from './routes/contracts'
import transactionsRouter from './routes/transactions'
import eventsRouter from './routes/events'
import networkRouter from './routes/network'
import searchRouter from './routes/search'

const router = Router()

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'contrace-api',
    timestamp: new Date().toISOString(),
    version: '0.1.0',
  })
})

// API v1 routes
const v1Router = Router()

// Mount all route modules
v1Router.use('/contracts', contractsRouter)
v1Router.use('/transactions', transactionsRouter)
v1Router.use('/events', eventsRouter)
v1Router.use('/network', networkRouter)
v1Router.use('/search', searchRouter)

// Mount v1 router with prefix
router.use('/api/v1', v1Router)

// API documentation endpoint
router.get('/api', (req, res) => {
  res.json({
    name: 'Contrace API',
    version: '1.0.0',
    description: 'REST API for Contrace smart contract analytics platform',
    endpoints: {
      v1: {
        contracts: {
          'GET /api/v1/contracts': 'List all indexed contracts (paginated)',
          'GET /api/v1/contracts/:contractId': 'Single contract detail + metadata',
          'GET /api/v1/contracts/:contractId/events': 'Paginated events for a contract',
          'GET /api/v1/contracts/:contractId/transactions': 'Paginated transactions for a contract',
          'GET /api/v1/contracts/:contractId/state': 'Current state key/value pairs',
          'GET /api/v1/contracts/:contractId/statistics': 'Contract statistics',
          'GET /api/v1/contracts/:contractId/activity': 'Contract activity timeline',
        },
        transactions: {
          'GET /api/v1/transactions/:hash': 'Single transaction detail',
          'GET /api/v1/transactions': 'List transactions (paginated, filterable)',
          'GET /api/v1/transactions/latest': 'Latest transactions',
          'GET /api/v1/transactions/ledger/:ledger': 'Transactions in a specific ledger',
          'GET /api/v1/transactions/account/:accountId': 'Transactions for a specific account',
          'GET /api/v1/transactions/statistics': 'Transaction statistics',
          'GET /api/v1/transactions/:hash/events': 'Events for a specific transaction',
          'GET /api/v1/transactions/failed': 'Failed transactions',
        },
        events: {
          'GET /api/v1/events': 'Global event feed (filterable by contract, type, ledger range)',
          'GET /api/v1/events/latest': 'Latest events',
          'GET /api/v1/events/ledger/:ledger': 'Events in a specific ledger',
          'GET /api/v1/events/contract/:contractId': 'Events for a specific contract',
          'GET /api/v1/events/types': 'Available event types',
          'GET /api/v1/events/statistics': 'Event statistics',
          'GET /api/v1/events/search': 'Search events by content',
          'GET /api/v1/events/contract/:contractId/timeline': 'Event timeline for a contract',
        },
        network: {
          'GET /api/v1/network/stats': 'Total contracts, events, transactions indexed, latest ledger',
          'GET /api/v1/network/health': 'Network health status',
          'GET /api/v1/network/activity': 'Recent network activity',
          'GET /api/v1/network/top': 'Top contracts, accounts, etc.',
          'GET /api/v1/network/timeline': 'Network activity timeline',
          'GET /api/v1/network/metrics': 'Detailed network metrics',
        },
        search: {
          'GET /api/v1/search?q=': 'Search by contract ID, tx hash, or account',
          'GET /api/v1/search/contracts': 'Search contracts specifically',
          'GET /api/v1/search/transactions': 'Search transactions specifically',
          'GET /api/v1/search/events': 'Search events specifically',
          'GET /api/v1/search/suggestions': 'Get search suggestions',
        },
      },
    },
    pagination: {
      defaultLimit: 20,
      maxLimit: 100,
      parameters: ['page', 'limit', 'offset'],
    },
    responseFormat: {
      success: '{ data, meta: { page, limit, total, hasMore, filters? } }',
      error: '{ error: string, code: number }',
    },
  })
})

export default router
