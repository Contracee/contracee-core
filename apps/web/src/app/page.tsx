'use client'

import { useState, useEffect } from 'react'
import { BarChart3, FileCode, Activity, TrendingUp, Clock, AlertCircle } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import Link from 'next/link'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts'

interface NetworkStats {
  totalContracts: number
  activeContracts: number
  totalEvents: number
  totalTransactions: number
  latestLedger: number
  indexerStatus: 'healthy' | 'unhealthy'
}

interface RecentEvent {
  id: string
  contract_id: string
  event_type: string
  timestamp: string
  transaction_hash: string
  topics: string[]
  data: any
}

interface RecentTransaction {
  hash: string
  ledger: number
  source_account: string
  fee: number
  status: 'SUCCESS' | 'FAILED'
  created_at: string
}

interface ChartData {
  time: string
  events: number
  transactions: number
}

export default function Home() {
  const [networkStats, setNetworkStats] = useState<NetworkStats | null>(null)
  const [recentEvents, setRecentEvents] = useState<RecentEvent[]>([])
  const [recentTransactions, setRecentTransactions] = useState<RecentTransaction[]>([])
  const [chartData, setChartData] = useState<ChartData[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch network stats
        const statsResponse = await fetch('/api/v1/network/stats')
        if (statsResponse.ok) {
          const statsData = await statsResponse.json()
          setNetworkStats(statsData.data.overview)
        }

        // Fetch recent events
        const eventsResponse = await fetch('/api/v1/events/latest?limit=10')
        if (eventsResponse.ok) {
          const eventsData = await eventsResponse.json()
          setRecentEvents(eventsData.data)
        }

        // Fetch recent transactions
        const transactionsResponse = await fetch('/api/v1/transactions/latest?limit=10')
        if (transactionsResponse.ok) {
          const transactionsData = await transactionsResponse.json()
          setRecentTransactions(transactionsData.data)
        }

        // Fetch chart data (mock for now - would need timeline endpoint)
        const mockChartData: ChartData[] = [
          { time: '00:00', events: 120, transactions: 45 },
          { time: '04:00', events: 150, transactions: 52 },
          { time: '08:00', events: 180, transactions: 68 },
          { time: '12:00', events: 220, transactions: 85 },
          { time: '16:00', events: 195, transactions: 72 },
          { time: '20:00', events: 165, transactions: 61 },
        ]
        setChartData(mockChartData)
      } catch (error) {
        console.error('Failed to fetch data:', error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchData()
    const interval = setInterval(fetchData, 10000) // Update every 10 seconds
    return () => clearInterval(interval)
  }, [])

  const StatCard = ({ title, value, icon, change }: {
    title: string
    value: string | number
    icon: React.ReactNode
    change?: number
  }) => (
    <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-400 font-mono">{title}</p>
          <p className="text-2xl font-bold text-white font-mono mt-1">{value}</p>
          {change !== undefined && (
            <p className={`text-sm font-mono mt-2 ${change >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {change >= 0 ? '+' : ''}{change}%
            </p>
          )}
        </div>
        <div className="text-gray-400">{icon}</div>
      </div>
    </div>
  )

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="h-8 w-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-400 font-mono">Loading dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white font-mono">Network Overview</h1>
          <p className="text-gray-400 font-mono mt-1">
            Real-time analytics for Stellar/Soroban blockchain
          </p>
        </div>
        <div className="flex items-center space-x-2">
          {networkStats?.indexerStatus === 'healthy' ? (
            <div className="flex items-center space-x-2 text-green-400">
              <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse"></div>
              <span className="text-sm font-mono">Indexer Active</span>
            </div>
          ) : (
            <div className="flex items-center space-x-2 text-red-400">
              <AlertCircle className="h-4 w-4" />
              <span className="text-sm font-mono">Indexer Offline</span>
            </div>
          )}
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Contracts"
          value={networkStats?.totalContracts.toLocaleString() || '0'}
          icon={<FileCode className="h-6 w-6" />}
          change={12.5}
        />
        <StatCard
          title="Total Events"
          value={networkStats?.totalEvents.toLocaleString() || '0'}
          icon={<Activity className="h-6 w-6" />}
          change={8.3}
        />
        <StatCard
          title="Total Transactions"
          value={networkStats?.totalTransactions.toLocaleString() || '0'}
          icon={<BarChart3 className="h-6 w-6" />}
          change={-2.1}
        />
        <StatCard
          title="Latest Ledger"
          value={networkStats?.latestLedger.toLocaleString() || '0'}
          icon={<TrendingUp className="h-6 w-6" />}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-white font-mono mb-4">Activity Timeline</h3>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="time" stroke="#9ca3af" />
              <YAxis stroke="#9ca3af" />
              <Tooltip 
                contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151' }}
                labelStyle={{ color: '#f3f4f6' }}
              />
              <Line type="monotone" dataKey="events" stroke="#3b82f6" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="transactions" stroke="#10b981" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-white font-mono mb-4">Event Distribution</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="time" stroke="#9ca3af" />
              <YAxis stroke="#9ca3af" />
              <Tooltip 
                contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151' }}
                labelStyle={{ color: '#f3f4f6' }}
              />
              <Bar dataKey="events" fill="#3b82f6" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Events */}
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-white font-mono">Recent Events</h3>
            <Link href="/events" className="text-blue-400 hover:text-blue-300 text-sm font-mono">
              View All
            </Link>
          </div>
          <div className="space-y-3">
            {recentEvents.slice(0, 5).map((event) => (
              <div key={event.id} className="border-b border-gray-800 pb-3 last:border-0">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <p className="text-sm font-mono text-blue-400">{event.event_type}</p>
                    <p className="text-xs text-gray-400 font-mono mt-1">
                      Contract: {event.contract_id.slice(0, 8)}...{event.contract_id.slice(-8)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-400 font-mono">
                      {formatDistanceToNow(new Date(event.timestamp), { addSuffix: true })}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-white font-mono">Recent Transactions</h3>
            <Link href="/transactions" className="text-blue-400 hover:text-blue-300 text-sm font-mono">
              View All
            </Link>
          </div>
          <div className="space-y-3">
            {recentTransactions.slice(0, 5).map((tx) => (
              <div key={tx.hash} className="border-b border-gray-800 pb-3 last:border-0">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <Link 
                      href={`/transactions/${tx.hash}`}
                      className="text-sm font-mono text-blue-400 hover:text-blue-300"
                    >
                      {tx.hash.slice(0, 10)}...{tx.hash.slice(-8)}
                    </Link>
                    <p className="text-xs text-gray-400 font-mono mt-1">
                      From: {tx.source_account.slice(0, 8)}...{tx.source_account.slice(-8)}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className={`text-xs font-mono px-2 py-1 rounded ${
                      tx.status === 'SUCCESS' 
                        ? 'bg-green-900 text-green-300' 
                        : 'bg-red-900 text-red-300'
                    }`}>
                      {tx.status}
                    </span>
                    <p className="text-xs text-gray-400 font-mono mt-1">
                      {tx.fee} XLM
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
