'use client'

import { useState, useEffect } from 'react'
import { 
  Activity, 
  Filter, 
  Search, 
  RefreshCw, 
  Clock,
  Hash,
  FileCode,
  ExternalLink
} from 'lucide-react'
import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'

interface Event {
  id: string
  contract_id: string
  ledger: number
  timestamp: string
  event_type: string
  topics: string[]
  data: any
  transaction_hash: string
}

interface FilterConfig {
  contractId: string
  eventTypes: string[]
  fromLedger: string
  toLedger: string
}

export default function EventsPage() {
  const [events, setEvents] = useState<Event[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [showFilters, setShowFilters] = useState(false)
  const [filters, setFilters] = useState<FilterConfig>({
    contractId: '',
    eventTypes: [],
    fromLedger: '',
    toLedger: '',
  })
  const [availableEventTypes, setAvailableEventTypes] = useState<string[]>([])

  const limit = 50

  useEffect(() => {
    fetchEvents()
    fetchEventTypes()
    
    // Auto-refresh every 10 seconds
    const interval = setInterval(() => {
      if (!showFilters) {
        fetchEvents()
      }
    }, 10000)

    return () => clearInterval(interval)
  }, [page, filters])

  const fetchEvents = async () => {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        ...(filters.contractId && { contractId: filters.contractId }),
        ...(filters.eventTypes.length > 0 && { eventTypes: filters.eventTypes.join(',') }),
        ...(filters.fromLedger && { fromLedger: filters.fromLedger }),
        ...(filters.toLedger && { toLedger: filters.toLedger }),
      })

      const response = await fetch(`/api/v1/events?${params}`)
      if (response.ok) {
        const data = await response.json()
        setEvents(data.data)
        setTotal(data.meta.total)
      }
    } catch (error) {
      console.error('Failed to fetch events:', error)
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }

  const fetchEventTypes = async () => {
    try {
      const response = await fetch('/api/v1/events/types')
      if (response.ok) {
        const data = await response.json()
        setAvailableEventTypes(data.data)
      }
    } catch (error) {
      console.error('Failed to fetch event types:', error)
    }
  }

  const handleRefresh = () => {
    setIsRefreshing(true)
    fetchEvents()
  }

  const handleFilterChange = (key: keyof FilterConfig, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value }))
    setPage(1) // Reset to first page when filters change
  }

  const toggleEventType = (eventType: string) => {
    setFilters(prev => ({
      ...prev,
      eventTypes: prev.eventTypes.includes(eventType)
        ? prev.eventTypes.filter(t => t !== eventType)
        : [...prev.eventTypes, eventType]
    }))
    setPage(1)
  }

  const clearFilters = () => {
    setFilters({
      contractId: '',
      eventTypes: [],
      fromLedger: '',
      toLedger: '',
    })
    setPage(1)
  }

  const totalPages = Math.ceil(total / limit)

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white font-mono">Global Event Feed</h1>
          <p className="text-gray-400 font-mono mt-1">
            Real-time events from all contracts (auto-refreshes every 10s)
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center space-x-2 px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-gray-300 hover:text-white hover:bg-gray-700 transition-colors"
          >
            <Filter className="h-4 w-4" />
            <span className="text-sm font-mono">Filters</span>
          </button>
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="flex items-center space-x-2 px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-gray-300 hover:text-white hover:bg-gray-700 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="text-sm font-mono">Refresh</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2 font-mono">Contract ID</label>
              <input
                type="text"
                value={filters.contractId}
                onChange={(e) => handleFilterChange('contractId', e.target.value)}
                placeholder="Filter by contract..."
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2 font-mono">From Ledger</label>
              <input
                type="number"
                value={filters.fromLedger}
                onChange={(e) => handleFilterChange('fromLedger', e.target.value)}
                placeholder="Start ledger..."
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2 font-mono">To Ledger</label>
              <input
                type="number"
                value={filters.toLedger}
                onChange={(e) => handleFilterChange('toLedger', e.target.value)}
                placeholder="End ledger..."
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2 font-mono">Event Types</label>
              <div className="flex flex-wrap gap-2 max-h-20 overflow-y-auto">
                {availableEventTypes.slice(0, 10).map((eventType) => (
                  <button
                    key={eventType}
                    onClick={() => toggleEventType(eventType)}
                    className={`px-2 py-1 rounded text-xs font-mono transition-colors ${
                      filters.eventTypes.includes(eventType)
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                    }`}
                  >
                    {eventType}
                  </button>
                ))}
              </div>
            </div>
          </div>
          
          <div className="flex items-center justify-between mt-4">
            <div className="text-sm text-gray-400 font-mono">
              {filters.eventTypes.length > 0 && (
                <span>Selected types: {filters.eventTypes.join(', ')}</span>
              )}
            </div>
            <button
              onClick={clearFilters}
              className="px-3 py-1 bg-gray-800 border border-gray-700 rounded text-sm font-mono text-gray-300 hover:bg-gray-700 transition-colors"
            >
              Clear Filters
            </button>
          </div>
        </div>
      )}

      {/* Stats Bar */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-6">
            <div>
              <p className="text-sm text-gray-400 font-mono">Total Events</p>
              <p className="text-lg font-bold text-white font-mono">{total.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-sm text-gray-400 font-mono">Event Types</p>
              <p className="text-lg font-bold text-blue-400 font-mono">{availableEventTypes.length}</p>
            </div>
            <div>
              <p className="text-sm text-gray-400 font-mono">Page</p>
              <p className="text-lg font-bold text-white font-mono">{page} of {totalPages || 1}</p>
            </div>
          </div>
          {isRefreshing && (
            <div className="flex items-center space-x-2 text-blue-400">
              <RefreshCw className="h-4 w-4 animate-spin" />
              <span className="text-sm font-mono">Refreshing...</span>
            </div>
          )}
        </div>
      </div>

      {/* Events Feed */}
      <div className="space-y-4">
        {events.map((event) => (
          <div key={event.id} className="bg-gray-900 border border-gray-800 rounded-lg p-4 hover:bg-gray-800 transition-colors">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-3">
                <Activity className="h-4 w-4 text-blue-400" />
                <span className="text-blue-400 font-mono text-sm font-semibold">{event.event_type}</span>
                <Link 
                  href={`/contracts/${event.contract_id}`}
                  className="text-gray-400 hover:text-white font-mono text-xs flex items-center space-x-1"
                >
                  <FileCode className="h-3 w-3" />
                  <span>{event.contract_id.slice(0, 8)}...{event.contract_id.slice(-8)}</span>
                </Link>
              </div>
              <div className="flex items-center space-x-3 text-gray-400 font-mono text-xs">
                <span>Ledger {event.ledger}</span>
                <span>{formatDistanceToNow(new Date(event.timestamp), { addSuffix: true })}</span>
                <Link 
                  href={`/transactions/${event.transaction_hash}`}
                  className="flex items-center space-x-1 hover:text-white"
                >
                  <Hash className="h-3 w-3" />
                  <span>{event.transaction_hash.slice(0, 8)}...{event.transaction_hash.slice(-8)}</span>
                </Link>
              </div>
            </div>
            
            <div className="space-y-2">
              {event.topics.length > 0 && (
                <div>
                  <p className="text-xs text-gray-400 font-mono mb-1">Topics:</p>
                  <div className="flex flex-wrap gap-2">
                    {event.topics.map((topic, index) => (
                      <code key={index} className="bg-gray-800 px-2 py-1 rounded text-xs text-gray-300 font-mono">
                        {topic}
                      </code>
                    ))}
                  </div>
                </div>
              )}
              
              <div>
                <p className="text-xs text-gray-400 font-mono mb-1">Data:</p>
                <pre className="bg-gray-800 p-2 rounded text-xs text-gray-300 font-mono overflow-x-auto max-h-32 overflow-y-auto">
                  {JSON.stringify(event.data, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        ))}
      </div>

      {events.length === 0 && !isLoading && (
        <div className="text-center py-12">
          <Activity className="h-12 w-12 text-gray-600 mx-auto mb-4" />
          <p className="text-gray-400 font-mono">No events found</p>
          <p className="text-gray-500 font-mono text-sm mt-2">
            Try adjusting your filters or wait for new events
          </p>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-6">
          <div className="text-sm text-gray-400 font-mono">
            Showing {((page - 1) * limit) + 1} to {Math.min(page * limit, total)} of {total} events
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setPage(prev => Math.max(1, prev - 1))}
              disabled={page === 1}
              className="px-3 py-1 bg-gray-800 border border-gray-700 rounded text-sm font-mono text-gray-300 hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <span className="text-sm text-gray-400 font-mono">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage(prev => Math.min(totalPages, prev + 1))}
              disabled={page === totalPages}
              className="px-3 py-1 bg-gray-800 border border-gray-700 rounded text-sm font-mono text-gray-300 hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
