'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@contrace/ui'
import { 
  Home, 
  FileCode, 
  Activity, 
  Search, 
  BarChart3, 
  Settings,
  Menu,
  X
} from 'lucide-react'
import { useState } from 'react'

const navigation = [
  { name: 'Overview', href: '/', icon: Home },
  { name: 'Contracts', href: '/contracts', icon: FileCode },
  { name: 'Transactions', href: '/transactions', icon: Activity },
  { name: 'Events', href: '/events', icon: Search },
  { name: 'Analytics', href: '/analytics', icon: BarChart3 },
  { name: 'Settings', href: '/settings', icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  return (
    <>
      {/* Mobile menu button */}
      <div className="lg:hidden fixed top-4 left-4 z-50">
        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="p-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 hover:text-white hover:bg-gray-700"
        >
          {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile overlay */}
      {isMobileMenuOpen && (
        <div 
          className="lg:hidden fixed inset-0 z-40 bg-black bg-opacity-50"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={cn(
        "fixed inset-y-0 left-0 z-50 w-64 bg-gray-900 border-r border-gray-800 transform transition-transform duration-200 ease-in-out",
        "lg:translate-x-0 lg:static lg:inset-0",
        isMobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}>
        <div className="flex h-full flex-col">
          {/* Logo */}
          <div className="flex h-16 items-center px-6 border-b border-gray-800">
            <Link href="/" className="flex items-center space-x-3">
              <div className="h-8 w-8 rounded bg-gradient-to-br from-blue-500 to-purple-600" />
              <span className="text-xl font-bold text-white">Contrace</span>
            </Link>
          </div>

          {/* Navigation */}
          <nav className="flex-1 space-y-1 px-3 py-4">
            {navigation.map((item) => {
              const isActive = pathname === item.href
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    "flex items-center space-x-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-gray-800 text-white border border-gray-700"
                      : "text-gray-400 hover:text-white hover:bg-gray-800"
                  )}
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  <item.icon className="h-5 w-5" />
                  <span className="font-mono">{item.name}</span>
                </Link>
              )
            })}
          </nav>

          {/* Network Status */}
          <div className="border-t border-gray-800 p-4">
            <div className="flex items-center space-x-2">
              <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-xs text-gray-400 font-mono">Network: Testnet</span>
            </div>
            <div className="mt-2 text-xs text-gray-500 font-mono">
              RPC: soroban-testnet.stellar.org
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
