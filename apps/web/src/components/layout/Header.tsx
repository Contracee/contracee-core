'use client'

import { SearchBar } from '../SearchBar'
import { NetworkStatus } from '../NetworkStatus'

export function Header() {
  return (
    <header className="h-16 bg-gray-900 border-b border-gray-800 flex items-center justify-between px-6">
      <div className="flex items-center space-x-4 flex-1">
        <div className="flex-1 max-w-md">
          <SearchBar />
        </div>
      </div>
      
      <div className="flex items-center space-x-4">
        <NetworkStatus />
      </div>
    </header>
  )
}
