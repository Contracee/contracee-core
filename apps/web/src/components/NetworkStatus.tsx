'use client'

import { useState, useEffect } from 'react'
import { Activity, AlertCircle, CheckCircle } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'

interface NetworkStats {
  totalContracts: number
  activeContracts: number
  totalEvents: number
  totalTransactions: number
  latestLedger: number
  indexerStatus: 'healthy' | 'unhealthy'
  lastActivity: string
}

export function NetworkStatus() {
  const [stats, setStats] = useState<NetworkStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await fetch('/api/v1/network/stats')
        if (response.ok) {
          const data = await response.json()
          setStats(data.data.overview)
        }
      } catch (error) {
        console.error('Failed to fetch network stats:', error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchStats()
    const interval = setInterval(fetchStats, 30000) // Update every 30 seconds
    return () => clearInterval(interval)
  }, [])

  if (isLoading || !stats) {
    return (
      <div className="flex items-center space-x-2 text-sm text-gray-400 font-mono">
        <div className="h-2 w-2 rounded-full bg-gray-500 animate-pulse" />
        <span>Loading...</span>
      </div>
    )
  }

  const getStatusIcon = () => {
    switch (stats.indexerStatus) {
      case 'healthy':
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case 'unhealthy':
        return <AlertCircle className="h-4 w-4 text-red-500" />
      default:
        return <Activity className="h-4 w-4 text-yellow-500" />
    }
  }

  const getStatusColor = () => {
    switch (stats.indexerStatus) {
      case 'healthy':
        return 'text-green-400'
      case 'unhealthy':
        return 'text-red-400'
      default:
        return 'text-yellow-400'
    }
  }

  return (
    <div className="flex items-center space-x-6">
      <div className="flex items-center space-x-2">
        {getStatusIcon()}
        <span className={`text-sm font-mono ${getStatusColor()}`}>
          {stats.indexerStatus}
        </span>
      </div>
      
      <div className="flex items-center space-x-4 text-sm text-gray-400 font-mono">
        <div className="flex items-center space-x-1">
          <span>Ledger:</span>
          <span className="text-white">{stats.latestLedger.toLocaleString()}</span>
        </div>
        
        <div className="hidden md:flex items-center space-x-1">
          <span>Contracts:</span>
          <span className="text-white">{stats.totalContracts.toLocaleString()}</span>
        </div>
        
        <div className="hidden lg:flex items-center space-x-1">
          <span>Events:</span>
          <span className="text-white">{stats.totalEvents.toLocaleString()}</span>
        </div>
      </div>
    </div>
  )
}
