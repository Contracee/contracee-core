'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { 
  ArrowLeft, 
  Copy, 
  CheckCircle, 
  XCircle, 
  Activity, 
  Clock,
  User,
  DollarSign,
  Hash,
  ExternalLink
} from 'lucide-react'
import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'

interface Transaction {
  hash: string
  ledger: number
  source_account: string
  fee: number
  status: 'SUCCESS' | 'FAILED'
  operations: any[]
  created_at: string
  updated_at: string
  events?: TransactionEvent[]
}

interface TransactionEvent {
  id: string
  contract_id: string
  ledger: number
  timestamp: string
  event_type: string
  topics: string[]
  data: any
  transaction_hash: string
}

export default function TransactionDetailPage() {
  const params = useParams()
  const router = useRouter()
  const hash = params.hash as string

  const [transaction, setTransaction] = useState<Transaction | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!hash) return

    const fetchTransaction = async () => {
      setIsLoading(true)
      try {
        const response = await fetch(`/api/v1/transactions/${hash}`)
        if (response.ok) {
          const data = await response.json()
          setTransaction(data.data)
        } else {
          router.push('/transactions')
        }
      } catch (error) {
        console.error('Failed to fetch transaction:', error)
        router.push('/transactions')
      } finally {
        setIsLoading(false)
      }
    }

    fetchTransaction()
  }, [hash])

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="h-8 w-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-400 font-mono">Loading transaction details...</p>
        </div>
      </div>
    )
  }

  if (!transaction) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <Hash className="h-12 w-12 text-gray-600 mx-auto mb-4" />
          <p className="text-gray-400 font-mono">Transaction not found</p>
          <Link href="/transactions" className="text-blue-400 hover:text-blue-300 font-mono text-sm mt-2 inline-block">
            Back to Transactions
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
          href="/transactions"
          className="flex items-center space-x-2 text-gray-400 hover:text-white font-mono text-sm mb-4 inline-block"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Transactions</span>
        </Link>
        
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white font-mono">Transaction Details</h1>
            <div className="flex items-center space-x-2 mt-2">
              <code className="bg-gray-800 px-3 py-1 rounded text-blue-400 font-mono text-sm">
                {transaction.hash}
              </code>
              <button
                onClick={() => copyToClipboard(transaction.hash)}
                className="p-1 text-gray-400 hover:text-white transition-colors"
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>
          </div>
          
          <div className={`flex items-center space-x-2 px-3 py-1 rounded-full text-sm font-mono ${
            transaction.status === 'SUCCESS' 
              ? 'bg-green-900 text-green-300' 
              : 'bg-red-900 text-red-300'
          }`}>
            {transaction.status === 'SUCCESS' ? (
              <CheckCircle className="h-4 w-4" />
            ) : (
              <XCircle className="h-4 w-4" />
            )}
            <span>{transaction.status}</span>
          </div>
        </div>
      </div>

      {/* Transaction Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
          <div className="flex items-center space-x-2 mb-2">
            <Hash className="h-4 w-4 text-gray-400" />
            <p className="text-sm text-gray-400 font-mono">Ledger</p>
          </div>
          <p className="text-lg font-bold text-white font-mono">{transaction.ledger.toLocaleString()}</p>
        </div>
        
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
          <div className="flex items-center space-x-2 mb-2">
            <User className="h-4 w-4 text-gray-400" />
            <p className="text-sm text-gray-400 font-mono">Source Account</p>
          </div>
          <div className="flex items-center space-x-2">
            <code className="text-sm text-blue-400 font-mono">
              {transaction.source_account.slice(0, 8)}...{transaction.source_account.slice(-8)}
            </code>
            <button
              onClick={() => copyToClipboard(transaction.source_account)}
              className="p-1 text-gray-400 hover:text-white transition-colors"
            >
              <Copy className="h-3 w-3" />
            </button>
          </div>
        </div>
        
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
          <div className="flex items-center space-x-2 mb-2">
            <DollarSign className="h-4 w-4 text-gray-400" />
            <p className="text-sm text-gray-400 font-mono">Fee</p>
          </div>
          <p className="text-lg font-bold text-white font-mono">{transaction.fee} XLM</p>
        </div>
        
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
          <div className="flex items-center space-x-2 mb-2">
            <Clock className="h-4 w-4 text-gray-400" />
            <p className="text-sm text-gray-400 font-mono">Timestamp</p>
          </div>
          <p className="text-sm text-white font-mono">
            {formatDistanceToNow(new Date(transaction.created_at), { addSuffix: true })}
          </p>
        </div>
      </div>

      {/* Operations */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-6 mb-6">
        <h2 className="text-lg font-semibold text-white font-mono mb-4">Operations</h2>
        <div className="space-y-4">
          {transaction.operations.map((operation, index) => (
            <div key={index} className="border-b border-gray-800 pb-4 last:border-0">
              <div className="flex items-center justify-between mb-2">
                <span className="text-blue-400 font-mono text-sm">Operation {index + 1}</span>
                <span className="text-gray-400 font-mono text-xs">{operation.type}</span>
              </div>
              <pre className="bg-gray-800 p-3 rounded text-xs text-gray-300 font-mono overflow-x-auto">
                {JSON.stringify(operation, null, 2)}
              </pre>
            </div>
          ))}
        </div>
      </div>

      {/* Events */}
      {transaction.events && transaction.events.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
          <h2 className="text-lg font-semibold text-white font-mono mb-4 flex items-center space-x-2">
            <Activity className="h-5 w-5" />
            <span>Events ({transaction.events.length})</span>
          </h2>
          <div className="space-y-4">
            {transaction.events.map((event) => (
              <div key={event.id} className="border-b border-gray-800 pb-4 last:border-0">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-3">
                    <span className="text-blue-400 font-mono text-sm">{event.event_type}</span>
                    <Link 
                      href={`/contracts/${event.contract_id}`}
                      className="text-gray-400 hover:text-white font-mono text-xs"
                    >
                      Contract: {event.contract_id.slice(0, 8)}...{event.contract_id.slice(-8)}
                    </Link>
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
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Raw Data */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
        <h2 className="text-lg font-semibold text-white font-mono mb-4">Raw Transaction Data</h2>
        <pre className="bg-gray-800 p-4 rounded text-xs text-gray-300 font-mono overflow-x-auto">
          {JSON.stringify(transaction, null, 2)}
        </pre>
      </div>
    </div>
  )
}
