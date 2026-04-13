'use client'

import { useState, useEffect } from 'react'
import { FileCode, ArrowUpDown, Filter, Search, ExternalLink } from 'lucide-react'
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

interface SortConfig {
  key: keyof Contract
  direction: 'asc' | 'desc'
}

interface FilterConfig {
  active: boolean | null
  search: string
}

export default function ContractsPage() {
  const [contracts, setContracts] = useState<Contract[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [sort, setSort] = useState<SortConfig>({ key: 'created_at', direction: 'desc' })
  const [filters, setFilters] = useState<FilterConfig>({ active: null, search: '' })
  const [showFilters, setShowFilters] = useState(false)

  const limit = 20

  useEffect(() => {
    fetchContracts()
  }, [page, sort, filters])

  const fetchContracts = async () => {
    setIsLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        orderBy: sort.key,
        orderDirection: sort.direction,
        ...(filters.active !== null && { active: filters.active.toString() }),
      })

      const response = await fetch(`/api/v1/contracts?${params}`)
      if (response.ok) {
        const data = await response.json()
        setContracts(data.data)
        setTotal(data.meta.total)
      }
    } catch (error) {
      console.error('Failed to fetch contracts:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSort = (key: keyof Contract) => {
    setSort(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }))
  }

  const filteredContracts = contracts.filter(contract => {
    if (filters.search) {
      const searchLower = filters.search.toLowerCase()
      return contract.contract_id.toLowerCase().includes(searchLower)
    }
    return true
  })

  const totalPages = Math.ceil(total / limit)

  const SortableHeader = ({ children, sortKey }: { 
    children: React.ReactNode
    sortKey: keyof Contract 
  }) => (
    <button
      onClick={() => handleSort(sortKey)}
      className="flex items-center space-x-1 text-left font-mono text-xs text-gray-400 hover:text-white transition-colors"
    >
      <span>{children}</span>
      <ArrowUpDown className="h-3 w-3" />
    </button>
  )

  if (isLoading && contracts.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="h-8 w-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-400 font-mono">Loading contracts...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white font-mono">Contract Explorer</h1>
          <p className="text-gray-400 font-mono mt-1">
            Browse and search indexed smart contracts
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
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2 font-mono">Search</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                  placeholder="Search contract ID..."
                  className="w-full pl-10 pr-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2 font-mono">Status</label>
              <div className="flex space-x-2">
                <button
                  onClick={() => setFilters(prev => ({ ...prev, active: null }))}
                  className={`px-3 py-2 rounded-lg text-sm font-mono transition-colors ${
                    filters.active === null
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                  }`}
                >
                  All
                </button>
                <button
                  onClick={() => setFilters(prev => ({ ...prev, active: true }))}
                  className={`px-3 py-2 rounded-lg text-sm font-mono transition-colors ${
                    filters.active === true
                      ? 'bg-green-600 text-white'
                      : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                  }`}
                >
                  Active
                </button>
                <button
                  onClick={() => setFilters(prev => ({ ...prev, active: false }))}
                  className={`px-3 py-2 rounded-lg text-sm font-mono transition-colors ${
                    filters.active === false
                      ? 'bg-red-600 text-white'
                      : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                  }`}
                >
                  Inactive
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Stats Bar */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-6">
            <div>
              <p className="text-sm text-gray-400 font-mono">Total Contracts</p>
              <p className="text-lg font-bold text-white font-mono">{total.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-sm text-gray-400 font-mono">Active</p>
              <p className="text-lg font-bold text-green-400 font-mono">
                {contracts.filter(c => c.active).length}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-400 font-mono">Inactive</p>
              <p className="text-lg font-bold text-red-400 font-mono">
                {contracts.filter(c => !c.active).length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Contracts Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-800 border-b border-gray-700">
              <tr>
                <th className="px-6 py-3">
                  <SortableHeader sortKey="contract_id">Contract ID</SortableHeader>
                </th>
                <th className="px-6 py-3">
                  <SortableHeader sortKey="first_ledger">Deploy Ledger</SortableHeader>
                </th>
                <th className="px-6 py-3">
                  <SortableHeader sortKey="total_events">Events</SortableHeader>
                </th>
                <th className="px-6 py-3">
                  <SortableHeader sortKey="total_transactions">Transactions</SortableHeader>
                </th>
                <th className="px-6 py-3">
                  <SortableHeader sortKey="last_ledger">Last Activity</SortableHeader>
                </th>
                <th className="px-6 py-3">
                  <SortableHeader sortKey="active">Status</SortableHeader>
                </th>
                <th className="px-6 py-3">
                  <SortableHeader sortKey="created_at">Created</SortableHeader>
                </th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {filteredContracts.map((contract) => (
                <tr key={contract.id} className="hover:bg-gray-800 transition-colors">
                  <td className="px-6 py-4">
                    <Link 
                      href={`/contracts/${contract.contract_id}`}
                      className="text-blue-400 hover:text-blue-300 font-mono text-sm flex items-center space-x-1"
                    >
                      <span>{contract.contract_id.slice(0, 8)}...{contract.contract_id.slice(-8)}</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-white font-mono text-sm">{contract.first_ledger.toLocaleString()}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-white font-mono text-sm">{contract.total_events.toLocaleString()}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-white font-mono text-sm">{contract.total_transactions.toLocaleString()}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-white font-mono text-sm">
                      {contract.last_ledger ? contract.last_ledger.toLocaleString() : 'Never'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-mono ${
                      contract.active 
                        ? 'bg-green-900 text-green-300' 
                        : 'bg-red-900 text-red-300'
                    }`}>
                      {contract.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-gray-400 font-mono text-sm">
                      {formatDistanceToNow(new Date(contract.created_at), { addSuffix: true })}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end space-x-2">
                      <Link
                        href={`/contracts/${contract.contract_id}`}
                        className="text-blue-400 hover:text-blue-300 font-mono text-sm"
                      >
                        View
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredContracts.length === 0 && !isLoading && (
          <div className="text-center py-12">
            <FileCode className="h-12 w-12 text-gray-600 mx-auto mb-4" />
            <p className="text-gray-400 font-mono">No contracts found</p>
            <p className="text-gray-500 font-mono text-sm mt-2">
              Try adjusting your filters or search terms
            </p>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-6">
          <div className="text-sm text-gray-400 font-mono">
            Showing {((page - 1) * limit) + 1} to {Math.min(page * limit, total)} of {total} contracts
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
