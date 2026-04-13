# @contrace/sdk

TypeScript SDK for Contrace API - Stellar/Soroban smart contract analytics and monitoring.

## Installation

```bash
npm install @contrace/sdk
# or
yarn add @contrace/sdk
# or
pnpm add @contrace/sdk
```

## Quick Start

```typescript
import { ContraceClient } from '@contrace/sdk'

// Initialize the client
const client = new ContraceClient({
  baseUrl: 'https://api.contrace.io',
  apiKey: 'your-api-key', // optional
})

// Get network statistics
const stats = await client.network.stats()
console.log('Total contracts:', stats.overview.totalContracts)

// Search for contracts
const contracts = await client.contracts.list({ limit: 10 })
console.log('Contracts:', contracts.data)
```

## Configuration

### Basic Configuration

```typescript
const client = new ContraceClient({
  baseUrl: 'https://api.contrace.io',
  apiKey: process.env.CONTRACE_API_KEY, // optional
  timeout: 30000, // optional, default 30s
  retries: 3, // optional, default 3
  userAgent: 'my-app/1.0.0', // optional
})
```

### Environment-specific Clients

```typescript
// Mainnet
const mainnetClient = ContraceClient.mainnet({
  apiKey: 'your-api-key',
})

// Testnet
const testnetClient = ContraceClient.testnet({
  apiKey: 'your-api-key',
})

// Custom endpoint
const customClient = ContraceClient.custom('https://my-api.example.com', {
  apiKey: 'your-api-key',
})
```

## API Reference

### Contracts

#### List Contracts
```typescript
const contracts = await client.contracts.list({
  page: 1,
  limit: 20,
  active: true,
  orderBy: 'total_events',
  orderDirection: 'DESC',
})
```

#### Get Contract Details
```typescript
const contract = await client.contracts.get('contract-id-here')
console.log('Contract:', contract.contract_id)
console.log('Total events:', contract.totalEvents)
```

#### Get Contract Events
```typescript
const events = await client.contracts.events('contract-id-here', {
  page: 1,
  limit: 50,
  eventTypes: ['transfer', 'mint'],
})
```

#### Get Contract State
```typescript
const state = await client.contracts.state('contract-id-here')
state.forEach(entry => {
  console.log(`Key: ${entry.key}, Value: ${entry.value}`)
})
```

#### Search Contracts
```typescript
const results = await client.contracts.search({
  query: 'token',
  limit: 10,
})
```

### Transactions

#### Get Transaction Details
```typescript
const transaction = await client.transactions.get('transaction-hash-here')
console.log('Status:', transaction.status)
console.log('Fee:', transaction.fee)
```

#### List Transactions
```typescript
const transactions = await client.transactions.list({
  page: 1,
  limit: 20,
  status: 'SUCCESS',
  fromLedger: 1000000,
  toLedger: 2000000,
})
```

#### Get Latest Transactions
```typescript
const latest = await client.transactions.latest({ limit: 10 })
```

#### Get Transactions by Account
```typescript
const accountTxs = await client.transactions.byAccount('G-account-address', {
  limit: 50,
})
```

### Events

#### List Events
```typescript
const events = await client.events.list({
  page: 1,
  limit: 50,
  contractId: 'contract-id-here',
  eventTypes: ['transfer', 'approval'],
})
```

#### Get Latest Events
```typescript
const latestEvents = await client.events.latest({ limit: 20 })
```

#### Get Events by Type
```typescript
const transferEvents = await client.events.byType('transfer', {
  limit: 100,
})
```

#### Get Event Types
```typescript
const eventTypes = await client.events.types()
console.log('Available event types:', eventTypes)
```

### Network

#### Get Network Statistics
```typescript
const stats = await client.network.stats()
console.log('Network overview:', stats.overview)
console.log('Contract statistics:', stats.contracts)
```

#### Get Network Health
```typescript
const health = await client.network.health()
console.log('Network status:', health.status)
```

#### Get Network Activity
```typescript
const activity = await client.network.activity({
  limit: 50,
  type: 'all',
})
```

#### Get Network Metrics
```typescript
const metrics = await client.network.metrics({
  timeRange: '24h',
  includeDetailed: true,
})
```

### Search

#### Universal Search
```typescript
const results = await client.search.query({
  q: 'token contract',
  type: 'all',
  limit: 20,
})
```

#### Get Search Suggestions
```typescript
const suggestions = await client.search.suggestions({
  q: 'tok',
  limit: 5,
})
```

#### Advanced Search
```typescript
const advancedResults = await client.search.advanced({
  query: 'defi',
  filters: {
    type: 'contract',
    fromLedger: 1000000,
    toLedger: 2000000,
    active: true,
  },
  sort: {
    field: 'relevance',
    direction: 'DESC',
  },
  limit: 50,
})
```

## Error Handling

The SDK provides comprehensive error handling with typed errors:

```typescript
import { ContraceError } from '@contrace/sdk'

try {
  const contract = await client.contracts.get('invalid-id')
} catch (error) {
  if (error instanceof ContraceError) {
    console.error('Error code:', error.code)
    console.error('Status code:', error.statusCode)
    console.error('User message:', error.getUserMessage())
    
    if (error.isNotFoundError()) {
      console.log('Contract not found')
    } else if (error.isNetworkError()) {
      console.log('Network connection failed')
    } else if (error.shouldRetry()) {
      console.log('Can retry this request')
    }
  }
}
```

## Pagination

All list methods return paginated responses:

```typescript
const contracts = await client.contracts.list({ limit: 20 })

console.log('Current page:', contracts.meta.page)
console.log('Total items:', contracts.meta.total)
console.log('Has more:', contracts.meta.hasMore)

// Navigate to next page
if (contracts.meta.hasMore) {
  const nextPage = await client.contracts.list({
    page: contracts.meta.page + 1,
    limit: 20,
  })
}
```

## Batch Operations

### Batch Requests
```typescript
const results = await client.batch([
  () => client.contracts.get('contract-1'),
  () => client.contracts.get('contract-2'),
  () => client.transactions.get('tx-hash'),
])
```

### Concurrent Requests
```typescript
const results = await client.concurrent([
  () => client.contracts.list({ limit: 10 }),
  () => client.events.latest({ limit: 10 }),
  () => client.network.stats(),
], 2) // max concurrency
```

## Real-time Data

### Event Streaming
```typescript
const stream = await client.events.stream({
  contractId: 'contract-id',
  eventTypes: ['transfer'],
})

console.log('Latest ledger:', stream.lastLedger)
console.log('Events:', stream.events)
```

## Utilities

### Test Connection
```typescript
const connection = await client.testConnection()
if (connection.success) {
  console.log('API is reachable, latency:', connection.latency)
} else {
  console.error('Connection failed:', connection.error)
}
```

### Get API Version
```typescript
const version = await client.getVersion()
console.log('API version:', version.version)
```

### Validate API Key
```typescript
const validation = await client.validateApiKey()
if (validation.valid) {
  console.log('API key is valid')
  console.log('Permissions:', validation.permissions)
} else {
  console.log('API key is invalid')
}
```

## TypeScript Support

The SDK provides full TypeScript support with comprehensive types:

```typescript
import type { 
  Contract, 
  Transaction, 
  Event, 
  NetworkStats,
  PaginatedResponse,
  ContraceClientConfig 
} from '@contrace/sdk'

const config: ContraceClientConfig = {
  baseUrl: 'https://api.contrace.io',
  timeout: 30000,
}

const client = new ContraceClient(config)

// Fully typed response
const contracts: PaginatedResponse<Contract> = await client.contracts.list()
```

## Rate Limits

The SDK automatically handles rate limits and provides information about your current limits:

```typescript
const limits = await client.getRateLimits()
console.log('Requests per minute:', limits.requestsPerMinute)
console.log('Remaining per minute:', limits.remaining.perMinute)
```

## Examples

### Monitoring Contract Activity

```typescript
async function monitorContract(contractId: string) {
  const contract = await client.contracts.get(contractId)
  console.log(`Monitoring contract: ${contract.contract_id}`)
  
  // Get recent events
  const events = await client.contracts.events(contractId, { limit: 10 })
  events.data.forEach(event => {
    console.log(`Event: ${event.event_type} at ${event.timestamp}`)
  })
  
  // Get current state
  const state = await client.contracts.state(contractId)
  console.log(`Contract has ${state.length} state entries`)
}
```

### Analytics Dashboard

```typescript
async function getDashboardData() {
  const [stats, latestContracts, latestEvents] = await client.concurrent([
    () => client.network.stats(),
    () => client.contracts.recentlyActive({ limit: 5 }),
    () => client.events.latest({ limit: 10 }),
  ])
  
  return {
    overview: stats.overview,
    contracts: latestContracts.data,
    events: latestEvents.data,
  }
}
```

### Search and Discovery

```typescript
async function discoverContracts(query: string) {
  // Get search suggestions
  const suggestions = await client.search.suggestions({ q: query })
  console.log('Suggestions:', suggestions)
  
  // Perform search
  const results = await client.search.query({ q: query, limit: 20 })
  
  // Group results by type
  const contracts = results.data.filter(r => r.type === 'contract')
  const transactions = results.data.filter(r => r.type === 'transaction')
  
  return { contracts, transactions }
}
```

## Browser Usage

The SDK works in browser environments:

```html
<script type="module">
  import { ContraceClient } from '@contrace/sdk'
  
  const client = new ContraceClient({
    baseUrl: 'https://api.contrace.io',
  })
  
  // Use the client
  const stats = await client.network.stats()
  console.log(stats)
</script>
```

## Node.js Usage

```javascript
const { ContraceClient } = require('@contrace/sdk')

const client = new ContraceClient({
  baseUrl: 'https://api.contrace.io',
  apiKey: process.env.CONTRACE_API_KEY,
})

async function main() {
  const stats = await client.network.stats()
  console.log(stats)
}

main().catch(console.error)
```

## Contributing

1. Clone the repository
2. Install dependencies: `pnpm install`
3. Build the SDK: `pnpm build`
4. Run tests: `pnpm test`
5. Make your changes
6. Test your changes: `pnpm test`
7. Build: `pnpm build`
8. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

- Documentation: [https://docs.contrace.io](https://docs.contrace.io)
- Issues: [GitHub Issues](https://github.com/contrace/contrace-core/issues)
- Discord: [Contrace Discord](https://discord.gg/contrace)
