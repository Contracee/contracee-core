'use client'

import { useState } from 'react'
import { ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight } from 'lucide-react'

interface Column<T> {
  key: keyof T
  label: string
  sortable?: boolean
  render?: (value: any, item: T) => React.ReactNode
}

interface DataTableProps<T> {
  data: T[]
  columns: Column<T>[]
  isLoading?: boolean
  pagination?: {
    page: number
    total: number
    limit: number
    onPageChange: (page: number) => void
  }
  sort?: {
    key: keyof T
    direction: 'asc' | 'desc'
    onSort: (key: keyof T) => void
  }
  emptyMessage?: string
  emptyDescription?: string
}

export function DataTable<T>({
  data,
  columns,
  isLoading = false,
  pagination,
  sort,
  emptyMessage = 'No data found',
  emptyDescription = 'Try adjusting your filters or search terms',
}: DataTableProps<T>) {
  const [expandedRows, setExpandedRows] = useState<Set<number | string>>(new Set())

  const toggleRowExpansion = (id: number | string) => {
    const newExpanded = new Set(expandedRows)
    if (newExpanded.has(id)) {
      newExpanded.delete(id)
    } else {
      newExpanded.add(id)
    }
    setExpandedRows(newExpanded)
  }

  const totalPages = pagination ? Math.ceil(pagination.total / pagination.limit) : 1

  if (isLoading && data.length === 0) {
    return (
      <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
        <div className="p-8 text-center">
          <div className="h-8 w-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-400 font-mono">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-800 border-b border-gray-700">
            <tr>
              {columns.map((column) => (
                <th key={String(column.key)} className="px-6 py-3">
                  {column.sortable && sort ? (
                    <button
                      onClick={() => sort.onSort(column.key)}
                      className="flex items-center space-x-1 text-left font-mono text-xs text-gray-400 hover:text-white transition-colors"
                    >
                      <span>{column.label}</span>
                      {sort.key === column.key ? (
                        sort.direction === 'asc' ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3" />
                      )}
                    </button>
                  ) : (
                    <span className="font-mono text-xs text-gray-400">{column.label}</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800">
            {data.map((item, index) => (
              <tr key={index} className="hover:bg-gray-800 transition-colors">
                {columns.map((column) => (
                  <td key={String(column.key)} className="px-6 py-4">
                    {column.render ? (
                      column.render(item[column.key], item)
                    ) : (
                      <span className="text-white font-mono text-sm">
                        {String(item[column.key])}
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data.length === 0 && (
        <div className="text-center py-12">
          <div className="h-12 w-12 bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-gray-600 text-2xl">-</span>
          </div>
          <p className="text-gray-400 font-mono">{emptyMessage}</p>
          <p className="text-gray-500 font-mono text-sm mt-2">{emptyDescription}</p>
        </div>
      )}

      {pagination && totalPages > 1 && (
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-800">
          <div className="text-sm text-gray-400 font-mono">
            Showing {((pagination.page - 1) * pagination.limit) + 1} to{' '}
            {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} items
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => pagination.onPageChange(pagination.page - 1)}
              disabled={pagination.page === 1}
              className="p-1 bg-gray-800 border border-gray-700 rounded text-gray-300 hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm text-gray-400 font-mono px-2">
              {pagination.page} of {totalPages}
            </span>
            <button
              onClick={() => pagination.onPageChange(pagination.page + 1)}
              disabled={pagination.page === totalPages}
              className="p-1 bg-gray-800 border border-gray-700 rounded text-gray-300 hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
