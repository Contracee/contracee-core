'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { 
  FileCode, 
  Activity, 
  ArrowLeft, 
  Copy, 
  ExternalLink, 
  ChevronDown,
  Database,
  Code,
  TrendingUp
} from 'lucide-react'
import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'

interface Contract {
  id: number
  contract_id: string
  first_ledger: number
  last_ledger: number | null
  total_events: number
  total_transactions: number
  active: boolean
  created_at: string
  updated_at: string
}

interface ContractEvent {
  id: string
  contract_id: string
  ledger: number
  timestamp: string
  event_type: string
  topics: string[]
  data: any
  transaction_hash: string
}

interface ContractTransaction {
  hash: string
  ledger: number
  source_account: string
  fee: number
  status: 'SUCCESS' | 'FAILED'
  created_at: string
}

interface ContractState {
  id: number
  contract_id: string
  key: string
  value: any
  last_updated_ledger: number
  created_at: string
  updated_at: string
}

type TabType = 'events' | 'transactions' | 'state' | 'abi'

export default function ContractDetailPage() {
  const params = useParams()
  const router = useRouter()
  const contractId = params.contractId as string

  const [contract, setContract] = useState<Contract | null>(null)
  const [events, setEvents] = useState<ContractEvent[]>([])
  const [transactions, setTransactions] = useState<ContractTransaction[]>([])
  const [state, setState] = useState<ContractState[]>([])
  const [activeTab, setActiveTab] = useState<TabType>('events')
  const [isLoading, setIsLoading] = useState(true)
  const [eventsPage, setEventsPage] = useState(1)
  const [transactionsPage, setTransactionsPage] = useState(1)
  const [eventsTotal, setEventsTotal] = useState(0)
  const [transactionsTotal, setTransactionsTotal] = useState(0)

  const limit = 20

  useEffect(() => {
    if (!contractId) return

    const fetchContractData = async () => {
      setIsLoading(true)
      try {
        // Fetch contract details
        const contractResponse = await fetch(`/api/v1/contracts/${contractId}`)
        if (contractResponse.ok) {
          const contractData = await contractResponse.json()
          setContract(contractData.data)
        } else {
          router.push('/contracts')
          return
        }

        // Fetch initial data based on active tab
        if (activeTab === 'events') {
          await fetchEvents()
        } else if (activeTab === 'transactions') {
          await fetchTransactions()
        } else if (activeTab === 'state') {
          await fetchState()
        }
      } catch (error) {
        console.error('Failed to fetch contract data:', error)
        router.push('/contracts')
      } finally {
        setIsLoading(false)
      }
    }

    fetchContractData()
  }, [contractId, activeTab])

  useEffect(() => {
    if (activeTab === 'events') {
      fetchEvents()
    } else if (activeTab === 'transactions') {
      fetchTransactions()
    }
  }, [eventsPage, transactionsPage, activeTab])

  const fetchEvents = async () => {
    try {
      const params = new URLSearchParams({
        page: eventsPage.toString(),
        limit: limit.toString(),
      })
      const response = await fetch(`/api/v1/contracts/${contractId}/events?${params}`)
      if (response.ok) {
        const data = await response.json()
        setEvents(data.data)
        setEventsTotal(data.meta.total)
      }
    } catch (error) {
      console.error('Failed to fetch events:', error)
    }
  }

  const fetchTransactions = async () => {
    try {
      const params = new URLSearchParams({
        page: transactionsPage.toString(),
        limit: limit.toString(),
      })
      const response = await fetch(`/api/v1/contracts/${contractId}/transactions?${params}`)
      if (response.ok) {
        const data = await response.json()
        setTransactions(data.data)
        setTransactionsTotal(data.meta.total)
      }
    } catch (error) {
      console.error('Failed to fetch transactions:', error)
    }
  }

  const fetchState = async () => {
    try {
      const response = await fetch(`/api/v1/contracts/${contractId}/state`)
      if (response.ok) {
        const data = await response.json()
        setState(Array.isArray(data.data) ? data.data : [data.data])
      }
    } catch (error) {
      console.error('Failed to fetch state:', error)
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
  }

  const tabs = [
    { id: 'events' as TabType, label: 'Events', icon: Activity },
    { id: 'transactions' as TabType, label: 'Transactions', icon: TrendingUp },
    { id: 'state' as TabType, label: 'State', icon: Database },
    { id: 'abi' as TabType, label: 'ABI', icon: Code },
  ]

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="h-8 w-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-400 font-mono">Loading contract details...</p>
        </div>
      </div>
    )
  }

  if (!contract) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <FileCode className="h-12 w-12 text-gray-600 mx-auto mb-4" />
          <p className="text-gray-400 font-mono">Contract not found</p>
          <Link href="/contracts" className="text-blue-400 hover:text-blue-300 font-mono text-sm mt-2 inline-block">
            Back to Contracts
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <Link 
          href="/contracts"
          className="flex items-center space-x-2 text-gray-400 hover:text-white font-mono text-sm mb-4 inline-block"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Contracts</span>
        </Link>
        
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white font-mono">Contract Details</h1>
            <div className="flex items-center space-x-2 mt-2">
              <code className="bg-gray-800 px-3 py-1 rounded text-blue-400 font-mono text-sm">
                {contract.contract_id}
              </code>
              <button
                onClick={() => copyToClipboard(contract.contract_id)}
                className="p-1 text-gray-400 hover:text-white transition-colors"
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>
          </div>
          
          <div className={`px-3 py-1 rounded-full text-sm font-mono ${
            contract.active 
              ? 'bg-green-900 text-green-300' 
              : 'bg-red-900 text-red-300'
          }`}>
            {contract.active ? 'Active' : 'Inactive'}
          </div>
        </div>
      </div>

      {/* Contract Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
          <p className="text-sm text-gray-400 font-mono mb-1">Deploy Ledger</p>
          <p className="text-lg font-bold text-white font-mono">{contract.first_ledger.toLocaleString()}</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
          <p className="text-sm text-gray-400 font-mono mb-1">Total Events</p>
          <p className="text-lg font-bold text-white font-mono">{contract.total_events.toLocaleString()}</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
          <p className="text-sm text-gray-400 font-mono mb-1">Total Transactions</p>
          <p className="text-lg font-bold text-white font-mono">{contract.total_transactions.toLocaleString()}</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
          <p className="text-sm text-gray-400 font-mono mb-1">Last Activity</p>
          <p className="text-lg font-bold text-white font-mono">
            {contract.last_ledger ? contract.last_ledger.toLocaleString() : 'Never'}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-800 mb-6">
        <nav className="flex space-x-8">
          {tabs.map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 py-4 border-b-2 font-mono text-sm transition-colors ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-white'
                    : 'border-transparent text-gray-400 hover:text-gray-300'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            )
          })}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg">
        {/* Events Tab */}
        {activeTab === 'events' && (
          <div className="p-6">
            <div className="space-y-4">
              {events.map((event) => (
                <div key={event.id} className="border-b border-gray-800 pb-4 last:border-0">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-3">
                      <span className="text-blue-400 font-mono text-sm">{event.event_type}</span>
                      <span className="text-gray-400 font-mono text-xs">Ledger {event.ledger}</span>
                    </div>
                    <span className="text-gray-400 font-mono text-xs">
                      {formatDistanceToNow(new Date(event.timestamp), { addSuffix: true })}
                    </span>
                  </div>
                  
                  <div className="space-y-2">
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
                    
                    <div>
                      <p className="text-xs text-gray-400 font-mono mb-1">Data:</p>
                      <pre className="bg-gray-800 p-2 rounded text-xs text-gray-300 font-mono overflow-x-auto">
                        {JSON.stringify(event.data, null, 2)}
                      </pre>
                    </div>
                    
                    <div>
                      <Link 
                        href={`/transactions/${event.transaction_hash}`}
                        className="text-blue-400 hover:text-blue-300 font-mono text-xs"
                      >
                        Transaction: {event.transaction_hash.slice(0, 10)}...{event.transaction_hash.slice(-8)}
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            
            {events.length === 0 && (
              <div className="text-center py-12">
                <Activity className="h-12 w-12 text-gray-600 mx-auto mb-4" />
                <p className="text-gray-400 font-mono">No events found</p>
              </div>
            )}
            
            {/* Pagination */}
            {eventsTotal > limit && (
              <div className="flex items-center justify-between mt-6 pt-6 border-t border-gray-800">
                <div className="text-sm text-gray-400 font-mono">
                  Showing {((eventsPage - 1) * limit) + 1} to {Math.min(eventsPage * limit, eventsTotal)} of {eventsTotal} events
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setEventsPage(prev => Math.max(1, prev - 1))}
                    disabled={eventsPage === 1}
                    className="px-3 py-1 bg-gray-800 border border-gray-700 rounded text-sm font-mono text-gray-300 hover:bg-gray-700 disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setEventsPage(prev => Math.min(Math.ceil(eventsTotal / limit), prev + 1))}
                    disabled={eventsPage >= Math.ceil(eventsTotal / limit)}
                    className="px-3 py-1 bg-gray-800 border border-gray-700 rounded text-sm font-mono text-gray-300 hover:bg-gray-700 disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Transactions Tab */}
        {activeTab === 'transactions' && (
          <div className="p-6">
            <div className="space-y-4">
              {transactions.map((tx) => (
                <div key={tx.hash} className="border-b border-gray-800 pb-4 last:border-0">
                  <div className="flex items-center justify-between">
                    <Link 
                      href={`/transactions/${tx.hash}`}
                      className="text-blue-400 hover:text-blue-300 font-mono text-sm"
                    >
                      {tx.hash.slice(0, 10)}...{tx.hash.slice(-8)}
                    </Link>
                    <span className={`px-2 py-1 rounded text-xs font-mono ${
                      tx.status === 'SUCCESS' 
                        ? 'bg-green-900 text-green-300' 
                        : 'bg-red-900 text-red-300'
                    }`}>
                      {tx.status}
                    </span>
                  </div>
                  
                  <div className="mt-2 space-y-1">
                    <p className="text-xs text-gray-400 font-mono">
                      From: {tx.source_account.slice(0, 8)}...{tx.source_account.slice(-8)}
                    </p>
                    <p className="text-xs text-gray-400 font-mono">
                      Fee: {tx.fee} XLM
                    </p>
                    <p className="text-xs text-gray-400 font-mono">
                      {formatDistanceToNow(new Date(tx.created_at), { addSuffix: true })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            
            {transactions.length === 0 && (
              <div className="text-center py-12">
                <TrendingUp className="h-12 w-12 text-gray-600 mx-auto mb-4" />
                <p className="text-gray-400 font-mono">No transactions found</p>
              </div>
            )}
          </div>
        )}

        {/* State Tab */}
        {activeTab === 'state' && (
          <div className="p-6">
            <div className="space-y-4">
              {state.map((stateItem) => (
                <div key={stateItem.id} className="border-b border-gray-800 pb-4 last:border-0">
                  <div className="flex items-center justify-between mb-2">
                    <code className="bg-gray-800 px-2 py-1 rounded text-xs text-blue-400 font-mono">
                      {stateItem.key}
                    </code>
                    <span className="text-gray-400 font-mono text-xs">
                      Ledger {stateItem.last_updated_ledger}
                    </span>
                  </div>
                  <pre className="bg-gray-800 p-2 rounded text-xs text-gray-300 font-mono overflow-x-auto">
                    {JSON.stringify(stateItem.value, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
            
            {state.length === 0 && (
              <div className="text-center py-12">
                <Database className="h-12 w-12 text-gray-600 mx-auto mb-4" />
                <p className="text-gray-400 font-mono">No state data available</p>
              </div>
            )}
          </div>
        )}

        {/* ABI Tab */}
        {activeTab === 'abi' && (
          <div className="p-6">
            <div className="text-center py-12">
              <Code className="h-12 w-12 text-gray-600 mx-auto mb-4" />
              <p className="text-gray-400 font-mono">ABI not available</p>
              <p className="text-gray-500 font-mono text-sm mt-2">
                Contract ABI extraction is not yet implemented
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
