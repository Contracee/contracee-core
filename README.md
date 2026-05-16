# Contrace - Smart Contract Analytics for Stellar

[![CI](https://github.com/Contracee/contracee-core/workflows/CI/badge.svg)](https://github.com/Contracee/contracee-core/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/node/v/contracee-core)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)](https://www.typescriptlang.org/)
[![Stellar](https://img.shields.io/badge/Stellar-Soroban-purple)](https://www.stellar.org/)

Contrace is a production-grade smart contract analytics and monitoring platform for the Stellar blockchain, specifically designed for Soroban smart contracts. It provides real-time monitoring, advanced analytics, and comprehensive developer tools for Stellar blockchain development.

## Architecture Overview

Contrace is built as a TypeScript monorepo using pnpm workspaces and Turborepo for efficient development and deployment.

### Monorepo Structure

```
contrace-core/
```

## Applications

### `apps/web` - Next.js Frontend Dashboard
- **Framework**: Next.js 14 with App Router
- **Styling**: Tailwind CSS with custom design system
- **Features**: Real-time contract monitoring, analytics dashboard, developer tools
- **Port**: 3000

### `apps/api` - Node.js Express API Server
- **Framework**: Express.js with TypeScript
- **Features**: RESTful API, middleware for security and logging
- **Port**: 3001

## Packages

### `packages/indexer` - Stellar/Soroban Chain Data Indexer
- **Purpose**: Indexes blockchain data and contract events
- **Dependencies**: Stellar SDK, Soroban Client
- **Features**: Real-time event tracking, contract state monitoring

### `packages/sdk` - TypeScript SDK
- **Purpose**: Client SDK for interacting with Contrace API
- **Features**: Type-safe API client, Zod schemas for validation
- **Usage**: Easy integration for external applications

### `packages/ui` - Shared React Component Library
- **Purpose**: Reusable UI components for Contrace applications
- **Features**: Button, Card, Badge, Input components with Tailwind styling
- **Exports**: Components and utility functions

### `packages/config` - Shared Configuration
- **Purpose**: Shared TypeScript, ESLint, and Tailwind configurations
- **Features**: Standardized tooling across the monorepo

## Smart Contracts

### `contracts/tracer` - Rust Soroban Smart Contract
- **Language**: Rust
- **Framework**: Soroban SDK
- **Purpose**: Contract tracing and event recording
- **Features**: Contract registration, event tracking, statistics

## Getting Started

### Prerequisites

- Node.js 18+ 
- pnpm 8+
- Rust (for smart contract development)

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd contracee-core
```

2. Install dependencies:
```bash
pnpm install
```

3. Build all packages:
```bash
pnpm build
```

### Development

Start all applications in development mode:
```bash
pnpm dev
```

This will start:
- Next.js frontend on http://localhost:3000
- Express API server on http://localhost:3001

### Individual Package Development

#### Frontend Development
```bash
cd apps/web
pnpm dev
```

#### API Development
```bash
cd apps/api
pnpm dev
```

#### Smart Contract Development
```bash
cd contracts/tracer
cargo build
cargo test
```

## Available Scripts

### Root Level Scripts

- `pnpm build` - Build all packages and applications
- `pnpm dev` - Start all applications in development mode
- `pnpm lint` - Lint all packages and applications
- `pnpm test` - Run tests across all packages
- `pnpm type-check` - Type check all TypeScript packages
- `pnpm clean` - Clean build artifacts
- `pnpm format` - Format code with Prettier

### Package-Specific Scripts

Each package and application has its own set of scripts defined in their respective `package.json` files.

## Package Dependencies

The monorepo uses workspace references for internal dependencies:

- `@contrace/ui` - Shared React components
- `@contrace/sdk` - TypeScript SDK for API interactions
- `@contrace/indexer` - Blockchain data indexer
- `@contrace/config` - Shared configurations

## Environment Configuration

Create environment files for each application:

### API Environment (`apps/api/.env`)
```
PORT=3001
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
STELLAR_NETWORK=testnet
```

### Web Environment (`apps/web/.env.local`)
```
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_STELLAR_NETWORK=testnet
```

## Deployment

### Frontend Deployment
```bash
cd apps/web
pnpm build
# Deploy the .next directory to your hosting provider
```

### API Deployment
```bash
cd apps/api
pnpm build
# Deploy the dist directory to your server
```

### Smart Contract Deployment
```bash
cd contracts/tracer
cargo build --target wasm32-unknown-unknown --release
# Deploy the .wasm file to Stellar network
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

### Code Quality

- All TypeScript code uses strict mode
- ESLint configuration enforces consistent code style
- Prettier for code formatting
- Comprehensive test coverage required

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For support and questions:
- Create an issue in the GitHub repository
- Join our community Discord
- Check the documentation

## Roadmap

- [ ] Real-time WebSocket connections for live updates
- [ ] Advanced analytics and machine learning insights
- [ ] Multi-network support (mainnet, testnet, futurenet)
- [ ] Mobile application
- [ ] GraphQL API support
- [ ] Enhanced smart contract debugging tools

---

Built with TypeScript, Next.js, Rust, and Stellar Soroban.
