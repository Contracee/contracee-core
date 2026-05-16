# Contrace Architecture

This document provides a comprehensive overview of the Contrace system architecture, design decisions, and technical implementation details.

## Table of Contents

- [System Overview](#system-overview)
- [Architecture Diagram](#architecture-diagram)
- [Core Components](#core-components)
- [Data Flow](#data-flow)
- [Technology Stack](#technology-stack)
- [Design Patterns](#design-patterns)
- [Scalability Considerations](#scalability-considerations)
- [Security Considerations](#security-considerations)

## System Overview

Contrace is a distributed smart contract analytics platform for the Stellar blockchain, specifically designed for Soroban smart contracts. The system consists of:

- **Indexer**: Continuously monitors the Stellar blockchain and indexes contract events
- **API Server**: Provides RESTful API for querying indexed data
- **Web Dashboard**: User interface for visualizing contract analytics
- **SDK**: TypeScript client library for external integrations
- **Smart Contracts**: Rust-based Soroban contracts for enhanced tracing

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         Stellar Network                           │
│                    (Soroban Smart Contracts)                      │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Contrace Indexer                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │
│  │ Stellar      │  │ Event        │  │ Database     │           │
│  │ Client       │──▶ Parser       │──▶ Models      │           │
│  └──────────────┘  └──────────────┘  └──────────────┘           │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                      PostgreSQL Database                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │
│  │ Contracts    │  │ Events       │  │ Transactions │           │
│  │ Table        │  │ Table        │  │ Table        │           │
│  └──────────────┘  └──────────────┘  └──────────────┘           │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                       API Server (Express)                        │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │
│  │ Contracts    │  │ Events       │  │ Transactions │           │
│  │ Routes       │  │ Routes       │  │ Routes       │           │
│  └──────────────┘  └──────────────┘  └──────────────┘           │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Web Dashboard (Next.js)                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │
│  │ Contract     │  │ Event        │  │ Transaction  │           │
│  │ Views        │  │ Views        │  │ Views        │           │
│  └──────────────┘  └──────────────┘  └──────────────┘           │
└─────────────────────────────────────────────────────────────────┘
```

## Core Components

### Indexer (`packages/indexer`)

The indexer is responsible for continuously monitoring the Stellar blockchain and indexing contract-related data.

**Key Features:**
- Real-time ledger monitoring
- Event parsing and decoding
- Transaction tracking
- Contract state management
- Automatic retry logic
- Health monitoring

**Architecture:**
```typescript
ContraceIndexer
├── StellarClient (Blockchain interaction)
├── EventParser (Event decoding)
├── Database (PostgreSQL client)
└── Models (Data access layer)
    ├── EventModel
    ├── TransactionModel
    └── ContractModel
```

**Configuration:**
- `pollIntervalMs`: Time between ledger checks (default: 5000ms)
- `batchSize`: Number of ledgers to process per batch (default: 100)
- `maxRetries`: Maximum retry attempts (default: 5)
- `retryDelayMs`: Delay between retries (default: 1000ms)

### API Server (`apps/api`)

Express-based REST API that provides endpoints for querying indexed data.

**Endpoints:**
- `GET /api/contracts` - List contracts with filtering
- `GET /api/contracts/:id` - Get contract details
- `GET /api/events` - List events with filtering
- `GET /api/events/:id` - Get event details
- `GET /api/transactions` - List transactions
- `GET /api/transactions/:hash` - Get transaction details
- `GET /api/network/status` - Get network statistics
- `GET /api/search` - Search across contracts, transactions, accounts

**Middleware:**
- CORS handling
- Helmet security headers
- Rate limiting
- Request validation
- Error handling
- Logging (Morgan)

### Web Dashboard (`apps/web`)

Next.js 14 application with App Router for visualizing contract analytics.

**Features:**
- Real-time contract monitoring
- Event visualization
- Transaction tracking
- Network statistics dashboard
- Search functionality
- Responsive design

**Technology:**
- Next.js 14 with App Router
- TypeScript
- Tailwind CSS
- Custom component library (`packages/ui`)

### SDK (`packages/sdk`)

TypeScript client library for external applications to interact with the Contrace API.

**Features:**
- Type-safe API client
- Resource-based API (contracts, events, transactions, network, search)
- Zod schema validation
- Error handling
- Pagination support

**Usage Example:**
```typescript
import { ContraceClient } from '@contrace/sdk'

const client = new ContraceClient({
  apiKey: 'your-api-key',
  baseUrl: 'https://api.contrace.io'
})

const contracts = await client.contracts.list({ limit: 10 })
```

### UI Components (`packages/ui`)

Shared React component library used across the web dashboard.

**Components:**
- Button
- Card
- Badge
- Input
- DataTable
- Layout components

### Smart Contracts (`contracts/tracer`)

Rust-based Soroban smart contract for enhanced contract tracing capabilities.

**Features:**
- Contract registration
- Event recording
- Statistics tracking
- State management

## Data Flow

### Indexing Flow

1. **Ledger Discovery**: Indexer polls Stellar for latest ledger
2. **Event Fetching**: Retrieves events from new ledgers
3. **Event Parsing**: Decodes event topics and data
4. **Transaction Fetching**: Retrieves transaction details for events
5. **Database Storage**: Stores events, transactions, and contract data
6. **State Updates**: Updates contract state and statistics

### API Query Flow

1. **Request**: Client sends HTTP request to API
2. **Validation**: Request validated against schemas
3. **Database Query**: Query executed against PostgreSQL
4. **Response**: Data formatted and returned as JSON

### Web Dashboard Flow

1. **User Interaction**: User interacts with UI
2. **API Call**: Dashboard calls Contrace API
3. **Data Display**: Data rendered in components
4. **Real-time Updates**: WebSocket for live updates (planned)

## Technology Stack

### Backend
- **Runtime**: Node.js 18+
- **Language**: TypeScript 5.3
- **API Framework**: Express.js
- **Database**: PostgreSQL 15
- **Cache**: Redis 7
- **Blockchain**: Stellar SDK, Soroban Client
- **Package Manager**: pnpm 8

### Frontend
- **Framework**: Next.js 14
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **UI Components**: Custom component library

### Smart Contracts
- **Language**: Rust
- **Framework**: Soroban SDK
- **Target**: wasm32-unknown-unknown

### Development Tools
- **Build System**: Turborepo
- **Linting**: ESLint
- **Formatting**: Prettier
- **Testing**: Vitest
- **Type Checking**: TypeScript

## Design Patterns

### Repository Pattern

Database access is abstracted through model classes (EventModel, TransactionModel, ContractModel) that encapsulate SQL queries and data transformations.

### Factory Pattern

Client instances are created using factory functions (createStellarClientFromEnv, createDatabaseFromEnv) for easy configuration and testing.

### Observer Pattern

The indexer uses an event-driven architecture where ledger updates trigger processing workflows.

### Singleton Pattern

Database connections and Stellar clients are managed as singletons within their respective contexts.

## Scalability Considerations

### Horizontal Scaling

- **API Server**: Can be scaled horizontally behind a load balancer
- **Indexer**: Can run multiple instances with ledger range partitioning
- **Database**: PostgreSQL supports read replicas for query scaling

### Performance Optimizations

- **Batch Processing**: Events and transactions processed in batches
- **Database Indexing**: Strategic indexes on frequently queried columns
- **Connection Pooling**: PostgreSQL connection pooling
- **Caching**: Redis for frequently accessed data
- **Pagination**: All list endpoints support pagination

### Data Partitioning

Future enhancements may include:
- Time-based partitioning for events and transactions
- Contract-based sharding for large-scale deployments
- Geographic distribution for global availability

## Security Considerations

### API Security

- **API Key Authentication**: Required for API access
- **Rate Limiting**: Prevents abuse and ensures fair usage
- **CORS**: Configured for allowed origins
- **Security Headers**: Helmet for HTTP security headers
- **Input Validation**: Zod schemas for request validation

### Database Security

- **Environment Variables**: Credentials stored in environment variables
- **Least Privilege**: Database user has minimal required permissions
- **Connection Encryption**: SSL/TLS for database connections
- **Prepared Statements**: SQL injection prevention

### Smart Contract Security

- **Audited Code**: Smart contracts audited before deployment
- **Access Control**: Role-based access control in contracts
- **Upgrade Patterns**: Safe upgrade mechanisms for contract upgrades

## Future Enhancements

### Planned Features

- **WebSocket Support**: Real-time updates for live monitoring
- **GraphQL API**: Alternative query interface
- **Multi-Network Support**: Support for mainnet, testnet, and custom networks
- **Machine Learning**: Advanced analytics and anomaly detection
- **Mobile App**: Native mobile applications
- **Enhanced Debugging**: Contract debugging tools

### Architecture Improvements

- **Event Sourcing**: Event sourcing pattern for audit trails
- **CQRS**: Command Query Responsibility Segregation for complex queries
- **Microservices**: Potential migration to microservices architecture
- **Message Queue**: RabbitMQ/Kafka for async processing

## Monitoring and Observability

### Health Checks

- Indexer health endpoint
- API health endpoint
- Database health checks
- Stellar network connectivity checks

### Logging

- Structured logging with correlation IDs
- Log levels (debug, info, warn, error)
- Centralized log aggregation (planned)

### Metrics

- Request latency
- Error rates
- Indexer lag (ledger processing delay)
- Database query performance
- API rate limit utilization

## Deployment

### Development

```bash
pnpm dev
```

### Production

```bash
# Using Docker
docker-compose up -d

# Or manual deployment
pnpm build
pnpm start
```

### Environment Variables

See README.md for required environment variables for each service.

---

This architecture document is a living document and will be updated as the system evolves.
