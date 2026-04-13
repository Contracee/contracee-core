# Contrace Tracer Contract

A Soroban smart contract that acts as an on-chain registry for Stellar smart contracts, enabling structured trace event emission that the Contrace indexer can parse and analyze.

## Overview

The Contrace Tracer contract provides a centralized registry where smart contracts can register themselves and emit structured trace events. This enables comprehensive monitoring, analytics, and debugging of Soroban smart contract activity on the Stellar network.

## Features

- **Contract Registry**: Register and manage smart contract metadata
- **Structured Events**: Emit structured trace events with custom payloads
- **Authorization**: Secure access control with owner-based permissions
- **Event Indexing**: Optimized event structure for Contrace indexer compatibility
- **Query Interface**: Retrieve contract information and statistics
- **Pagination**: Efficient listing of contracts with pagination support

## Contract Interface

### Core Functions

#### `initialize(admin: Address)`
Initializes the tracer contract with an admin address.

- **Access**: Public (first call only)
- **Parameters**:
  - `admin`: Address of the contract administrator
- **Events**: Emits `CONTRACT_REGISTERED` event for the tracer itself

#### `register_contract(contract_id: Address, name: String, version: String)`
Registers a contract in the on-chain registry.

- **Access**: Public
- **Parameters**:
  - `contract_id`: Address of the contract to register
  - `name`: Human-readable contract name (max 64 chars)
  - `version`: Contract version string (max 16 chars)
- **Returns**: `Result<(), ContraceError>`
- **Events**: Emits `CONTRACT_REGISTERED` event
- **Errors**:
  - `AlreadyRegistered`: Contract already exists in registry
  - `InvalidPayload`: Invalid name or version format

#### `emit_trace(contract_id: Address, event_type: String, payload: Map<String, String>)`
Emits a structured trace event for a registered contract.

- **Access**: Contract owner or registered contract
- **Parameters**:
  - `contract_id`: Address of the registered contract
  - `event_type`: Type of event (max 32 chars)
  - `payload`: Event data as key-value pairs (max 10 entries)
- **Returns**: `Result<(), ContraceError>`
- **Events**: Emits `TRACE_EVENT` event
- **Errors**:
  - `NotRegistered`: Contract not found in registry
  - `Unauthorized`: Caller not authorized to emit traces
  - `InvalidPayload`: Invalid event type or payload format

#### `get_contract(contract_id: Address) -> Result<ContractInfo, ContraceError>`
Retrieves information about a registered contract.

- **Access**: Public
- **Parameters**:
  - `contract_id`: Address of the contract to query
- **Returns**: `ContractInfo` or error
- **Errors**:
  - `NotRegistered`: Contract not found in registry

#### `list_contracts() -> Vec<ContractInfo>`
Returns all registered contracts.

- **Access**: Public
- **Returns**: Vector of all `ContractInfo` entries

#### `list_contracts_paginated(offset: u32, limit: u32) -> Vec<ContractInfo>`
Returns contracts with pagination support.

- **Access**: Public
- **Parameters**:
  - `offset`: Starting index for pagination
  - `limit`: Maximum number of contracts to return
- **Returns**: Vector of `ContractInfo` entries

### Management Functions

#### `update_contract(contract_id: Address, name: String, version: String)`
Updates contract metadata (owner only).

- **Access**: Contract owner
- **Parameters**:
  - `contract_id`: Address of the contract to update
  - `name`: New contract name
  - `version`: New contract version
- **Returns**: `Result<(), ContraceError>`
- **Events**: Emits `CONTRACT_UPDATED` event

#### `unregister_contract(contract_id: Address)`
Removes a contract from the registry (owner only).

- **Access**: Contract owner
- **Parameters**:
  - `contract_id`: Address of the contract to unregister
- **Returns**: `Result<(), ContraceError>`
- **Events**: Emits `CONTRACT_UNREGISTERED` event

### Utility Functions

#### `is_registered(contract_id: Address) -> bool`
Checks if a contract is registered.

- **Access**: Public
- **Returns**: Boolean indicating registration status

#### `get_contract_count() -> u32`
Returns the total number of registered contracts.

- **Access**: Public
- **Returns`: Number of registered contracts

#### `get_contracts_by_owner(owner: Address) -> Vec<ContractInfo>`
Returns all contracts owned by a specific address.

- **Access**: Public
- **Parameters**:
  - `owner`: Address to filter by
- **Returns`: Vector of `ContractInfo` entries

#### `get_contract_stats(contract_id: Address) -> Result<(u64, u64, u64), ContraceError>`
Returns statistics for a contract.

- **Access**: Public
- **Parameters**:
  - `contract_id`: Address of the contract
- **Returns**: Tuple of (registered_at, updated_at, trace_count)

#### `get_admin() -> Address`
Returns the contract administrator address.

- **Access**: Public
- **Returns**: Admin address

#### `update_admin(new_admin: Address)`
Updates the contract administrator (admin only).

- **Access**: Current admin
- **Parameters**:
  - `new_admin`: New administrator address
- **Returns**: `Result<(), ContraceError>`

#### `get_version() -> u32`
Returns the tracer contract version.

- **Access**: Public
- **Returns`: Version number

## Data Structures

### `ContractInfo`
```rust
pub struct ContractInfo {
    pub contract_id: Address,
    pub name: String,
    pub version: String,
    pub owner: Address,
    pub registered_at: u64,
    pub updated_at: u64,
    pub trace_count: u64,
}
```

### `ContraceError`
```rust
pub enum ContraceError {
    AlreadyRegistered = 1,
    NotRegistered = 2,
    Unauthorized = 3,
    InvalidPayload = 4,
    ContractNotFound = 5,
    InsufficientBalance = 6,
}
```

## Events

The contract emits structured events that the Contrace indexer can parse:

### `CONTRACT_REGISTERED`
Emitted when a contract is registered.
```
Topics: (CONTRACE, CONTRACT_REGISTERED)
Data: (contract_id, name, version, caller, ledger_sequence, timestamp)
```

### `CONTRACT_UPDATED`
Emitted when contract metadata is updated.
```
Topics: (CONTRACE, CONTRACT_UPDATED)
Data: (contract_id, name, version, caller, ledger_sequence, timestamp)
```

### `CONTRACT_UNREGISTERED`
Emitted when a contract is unregistered.
```
Topics: (CONTRACE, CONTRACT_UNREGISTERED)
Data: (contract_id, caller, ledger_sequence, timestamp, trace_count)
```

### `TRACE_EVENT`
Emitted when a contract emits a trace event.
```
Topics: (CONTRACE, TRACE_EVENT)
Data: (contract_id, event_type, payload, caller, ledger_sequence, timestamp, trace_count)
```

## Usage Examples

### Registering a Contract

```rust
use soroban_sdk::{Address, Env, String};

// Register your contract with the tracer
tracer::ContraceTracer::register_contract(
    &env,
    env.current_contract_address(),
    String::from_str(&env, "MyToken"),
    String::from_str(&env, "1.0.0"),
)?;
```

### Emitting Trace Events

```rust
use soroban_sdk::{Map, String};

// Create event payload
let mut payload = Map::new(&env);
payload.set(String::from_str(&env, "from"), String::from_str(&env, "G..."));
payload.set(String::from_str(&env, "to"), String::from_str(&env, "G..."));
payload.set(String::from_str(&env, "amount"), String::from_str(&env, "1000"));

// Emit trace event
tracer::ContraceTracer::emit_trace(
    &env,
    env.current_contract_address(),
    String::from_str(&env, "TRANSFER"),
    payload,
)?;
```

### Querying Contract Information

```rust
// Check if contract is registered
if tracer::ContraceTracer::is_registered(&env, contract_address) {
    // Get contract details
    let info = tracer::ContraceTracer::get_contract(&env, contract_address)?;
    println!("Contract: {}, Version: {}", info.name, info.version);
    
    // Get statistics
    let (registered_at, updated_at, trace_count) = 
        tracer::ContraceTracer::get_contract_stats(&env, contract_address)?;
    println!("Traces: {}", trace_count);
}
```

## Deployment

### Prerequisites
- Rust 1.70+ with `wasm32-unknown-unknown` target
- Soroban CLI tools
- Stellar network access (testnet/mainnet)

### Build
```bash
cd contracts/tracer
cargo build --target wasm32-unknown-unknown --release
```

### Deploy (Testnet)
```bash
soroban contract deploy \
  --wasm target/wasm32-unknown-unknown/release/contrace_tracer.wasm \
  --source <your-account> \
  --network testnet
```

### Initialize
```bash
soroban contract invoke \
  --id <contract-id> \
  --network testnet \
  --source <admin-account> \
  -- function initialize \
  --args <admin-address>
```

## Integration with Contrace

The tracer contract is designed to work seamlessly with the Contrace indexing system:

1. **Automatic Indexing**: Events are structured for easy parsing by the Contrace indexer
2. **Rich Metadata**: Contract information and trace statistics are stored on-chain
3. **Real-time Monitoring**: Events are emitted in real-time for immediate indexing
4. **Historical Analysis**: Complete event history is maintained by the indexer

## Security Considerations

- **Authorization**: Only contract owners can update/unregister contracts
- **Input Validation**: All inputs are validated for length and format
- **Access Control**: Trace emission restricted to registered contracts and owners
- **Admin Controls**: Administrative functions protected by admin-only access

## Gas Optimization

- **Efficient Storage**: Uses Soroban persistent storage efficiently
- **Bounded Operations**: Limits on payload size and string lengths
- **Batch Operations**: Multiple contracts can be queried in single calls
- **Minimal Overhead**: Optimized event structure for indexer compatibility

## Testing

Run the comprehensive test suite:

```bash
cargo test
```

The tests cover:
- Contract registration and management
- Trace event emission
- Authorization and access control
- Input validation
- Error handling
- Pagination functionality
- Statistics and queries

## Contributing

1. Fork the repository
2. Create a feature branch
3. Add tests for new functionality
4. Ensure all tests pass
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

- Documentation: [https://docs.contrace.io](https://docs.contrace.io)
- Issues: [GitHub Issues](https://github.com/contrace/contrace-core/issues)
- Discord: [Contrace Discord](https://discord.gg/contrace)

## Version History

- **v1.0.0**: Initial release with core registry and trace functionality
- **v1.1.0**: Added pagination and enhanced statistics
- **v1.2.0**: Improved event structure for indexer compatibility
