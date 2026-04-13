#![no_std]
use soroban_sdk::{contract, contractimpl, Address, Env, Map, String, Vec, Symbol};

#[contract]
pub struct ContraceTracer;

#[derive(Clone, Debug, Eq, PartialEq)]
#[contracttype]
pub struct ContractInfo {
    pub contract_id: Address,
    pub name: String,
    pub version: String,
    pub owner: Address,
    pub registered_at: u64,
    pub updated_at: u64,
    pub trace_count: u64,
}

#[derive(Debug, Eq, PartialEq)]
#[contracttype]
pub enum ContraceError {
    AlreadyRegistered = 1,
    NotRegistered = 2,
    Unauthorized = 3,
    InvalidPayload = 4,
    ContractNotFound = 5,
    InsufficientBalance = 6,
}

// Event symbols for structured indexing
const CONTRACE: Symbol = Symbol::short("CONTRACE");
const CONTRACT_REGISTERED: Symbol = Symbol::short("CONTRACT_REG");
const CONTRACT_UPDATED: Symbol = Symbol::short("CONTRACT_UPD");
const CONTRACT_UNREGISTERED: Symbol = Symbol::short("CONTRACT_UNREG");
const TRACE_EVENT: Symbol = Symbol::short("TRACE_EVT");

// Storage keys
const REGISTRY: Symbol = Symbol::short("REGISTRY");
const CONTRACT_COUNT: Symbol = Symbol::short("COUNT");
const ADMIN: Symbol = Symbol::short("ADMIN");
const VERSION: Symbol = Symbol::short("VERSION");

#[contractimpl]
impl ContraceTracer {
    /// Initialize the tracer contract
    pub fn initialize(env: &Env, admin: Address) {
        if env.storage().instance().has(&ADMIN) {
            panic!("already initialized");
        }
        
        env.storage().instance().set(&ADMIN, &admin);
        env.storage().instance().set(&CONTRACT_COUNT, &0u32);
        env.storage().instance().set(&VERSION, &1u32);
        
        env.events().publish(
            (CONTRACE, CONTRACT_REGISTERED),
            (admin, String::from_str(env, "tracer"), String::from_str(env, "1.0.0")),
        );
    }

    /// Register a contract in the on-chain registry
    pub fn register_contract(
        env: &Env,
        contract_id: Address,
        name: String,
        version: String,
    ) -> Result<(), ContraceError> {
        let caller = env.invoker();
        
        // Check if contract is already registered
        if Self::is_contract_registered(env, &contract_id) {
            return Err(ContraceError::AlreadyRegistered);
        }

        // Validate inputs
        if name.is_empty() || version.is_empty() || name.len() > 64 || version.len() > 16 {
            return Err(ContraceError::InvalidPayload);
        }

        // Create contract info
        let contract_info = ContractInfo {
            contract_id: contract_id.clone(),
            name: name.clone(),
            version: version.clone(),
            owner: caller,
            registered_at: env.ledger().sequence(),
            updated_at: env.ledger().sequence(),
            trace_count: 0,
        };

        // Store in registry
        let mut registry: Map<Address, ContractInfo> = env
            .storage()
            .instance()
            .get(&REGISTRY)
            .unwrap_or_else(|| Map::new(env));
        
        registry.set(contract_id.clone(), contract_info);
        env.storage().instance().set(&REGISTRY, &registry);

        // Update contract count
        let mut count: u32 = env
            .storage()
            .instance()
            .get(&CONTRACT_COUNT)
            .unwrap_or(0);
        count += 1;
        env.storage().instance().set(&CONTRACT_COUNT, &count);

        // Emit registration event with structured data for indexer
        env.events().publish(
            (CONTRACE, CONTRACT_REGISTERED),
            (
                contract_id.clone(),
                name.clone(),
                version.clone(),
                caller,
                env.ledger().sequence(),
                env.ledger().timestamp(),
            ),
        );

        Ok(())
    }

    /// Emit a structured trace event
    pub fn emit_trace(
        env: &Env,
        contract_id: Address,
        event_type: String,
        payload: Map<String, String>,
    ) -> Result<(), ContraceError> {
        // Check if contract is registered
        if !Self::is_contract_registered(env, &contract_id) {
            return Err(ContraceError::NotRegistered);
        }

        // Validate inputs
        if event_type.is_empty() || event_type.len() > 32 || payload.len() > 10 {
            return Err(ContraceError::InvalidPayload);
        }

        let caller = env.invoker();
        
        // Get contract info for authorization and update
        let mut registry: Map<Address, ContractInfo> = env
            .storage()
            .instance()
            .get(&REGISTRY)
            .unwrap_or_else(|| Map::new(env));
        
        let mut contract_info = registry
            .get(contract_id.clone())
            .ok_or(ContraceError::NotRegistered)?;

        // Only registered contract or its owner can emit traces
        if caller != contract_id && caller != contract_info.owner {
            return Err(ContraceError::Unauthorized);
        }

        // Update trace count and timestamp
        contract_info.trace_count += 1;
        contract_info.updated_at = env.ledger().sequence();
        registry.set(contract_id.clone(), contract_info.clone());
        env.storage().instance().set(&REGISTRY, &registry);

        // Emit structured trace event for indexer
        env.events().publish(
            (CONTRACE, TRACE_EVENT),
            (
                contract_id.clone(),
                event_type.clone(),
                payload.clone(),
                caller,
                env.ledger().sequence(),
                env.ledger().timestamp(),
                contract_info.trace_count,
            ),
        );

        Ok(())
    }

    /// Get registered contract information
    pub fn get_contract(env: &Env, contract_id: Address) -> Result<ContractInfo, ContraceError> {
        let registry: Map<Address, ContractInfo> = env
            .storage()
            .instance()
            .get(&REGISTRY)
            .unwrap_or_else(|| Map::new(env));
        
        registry
            .get(contract_id)
            .ok_or(ContraceError::NotRegistered)
    }

    /// List all registered contracts
    pub fn list_contracts(env: &Env) -> Vec<ContractInfo> {
        let registry: Map<Address, ContractInfo> = env
            .storage()
            .instance()
            .get(&REGISTRY)
            .unwrap_or_else(|| Map::new(env));
        
        registry.values()
    }

    /// List contracts with pagination
    pub fn list_contracts_paginated(
        env: &Env,
        offset: u32,
        limit: u32,
    ) -> Vec<ContractInfo> {
        let all_contracts = Self::list_contracts(env);
        let start = offset as usize;
        let end = std::cmp::min(start + limit as usize, all_contracts.len());
        
        if start >= all_contracts.len() {
            Vec::new(env)
        } else {
            all_contracts.slice(start as u32, (end - start) as u32)
        }
    }

    /// Check if a contract is registered
    pub fn is_registered(env: &Env, contract_id: Address) -> bool {
        Self::is_contract_registered(env, &contract_id)
    }

    /// Get total number of registered contracts
    pub fn get_contract_count(env: &Env) -> u32 {
        env.storage()
            .instance()
            .get(&CONTRACT_COUNT)
            .unwrap_or(0)
    }

    /// Update contract information (only owner can update)
    pub fn update_contract(
        env: &Env,
        contract_id: Address,
        name: String,
        version: String,
    ) -> Result<(), ContraceError> {
        let caller = env.invoker();
        
        let mut registry: Map<Address, ContractInfo> = env
            .storage()
            .instance()
            .get(&REGISTRY)
            .unwrap_or_else(|| Map::new(env));
        
        let mut contract_info = registry
            .get(contract_id.clone())
            .ok_or(ContraceError::NotRegistered)?;

        // Only owner can update
        if caller != contract_info.owner {
            return Err(ContraceError::Unauthorized);
        }

        // Validate inputs
        if name.is_empty() || version.is_empty() || name.len() > 64 || version.len() > 16 {
            return Err(ContraceError::InvalidPayload);
        }

        // Update contract info
        contract_info.name = name.clone();
        contract_info.version = version.clone();
        contract_info.updated_at = env.ledger().sequence();
        
        registry.set(contract_id.clone(), contract_info.clone());
        env.storage().instance().set(&REGISTRY, &registry);

        // Emit update event
        env.events().publish(
            (CONTRACE, CONTRACT_UPDATED),
            (
                contract_id.clone(),
                name.clone(),
                version.clone(),
                caller,
                env.ledger().sequence(),
                env.ledger().timestamp(),
            ),
        );

        Ok(())
    }

    /// Unregister a contract (only owner can unregister)
    pub fn unregister_contract(env: &Env, contract_id: Address) -> Result<(), ContraceError> {
        let caller = env.invoker();
        
        let mut registry: Map<Address, ContractInfo> = env
            .storage()
            .instance()
            .get(&REGISTRY)
            .unwrap_or_else(|| Map::new(env));
        
        let contract_info = registry
            .get(contract_id.clone())
            .ok_or(ContraceError::NotRegistered)?;

        // Only owner can unregister
        if caller != contract_info.owner {
            return Err(ContraceError::Unauthorized);
        }

        // Remove from registry
        registry.remove(contract_id.clone());
        env.storage().instance().set(&REGISTRY, &registry);

        // Update contract count
        let mut count: u32 = env
            .storage()
            .instance()
            .get(&CONTRACT_COUNT)
            .unwrap_or(0);
        if count > 0 {
            count -= 1;
            env.storage().instance().set(&CONTRACT_COUNT, &count);
        }

        // Emit unregistration event
        env.events().publish(
            (CONTRACE, CONTRACT_UNREGISTERED),
            (
                contract_id.clone(),
                caller,
                env.ledger().sequence(),
                env.ledger().timestamp(),
                contract_info.trace_count,
            ),
        );

        Ok(())
    }

    /// Get contracts by owner
    pub fn get_contracts_by_owner(env: &Env, owner: Address) -> Vec<ContractInfo> {
        let registry: Map<Address, ContractInfo> = env
            .storage()
            .instance()
            .get(&REGISTRY)
            .unwrap_or_else(|| Map::new(env));
        
        let mut owner_contracts = Vec::new(env);
        for contract_info in registry.values() {
            if contract_info.owner == owner {
                owner_contracts.push_back(contract_info);
            }
        }
        
        owner_contracts
    }

    /// Get contract statistics
    pub fn get_contract_stats(env: &Env, contract_id: Address) -> Result<(u64, u64, u64), ContraceError> {
        let contract_info = Self::get_contract(env, contract_id)?;
        Ok((
            contract_info.registered_at,
            contract_info.updated_at,
            contract_info.trace_count,
        ))
    }

    /// Get admin address
    pub fn get_admin(env: &Env) -> Address {
        env.storage()
            .instance()
            .get(&ADMIN)
            .unwrap_or_else(|| panic!("contract not initialized"))
    }

    /// Update admin (only current admin can update)
    pub fn update_admin(env: &Env, new_admin: Address) -> Result<(), ContraceError> {
        let caller = env.invoker();
        let current_admin = Self::get_admin(env);
        
        if caller != current_admin {
            return Err(ContraceError::Unauthorized);
        }
        
        env.storage().instance().set(&ADMIN, &new_admin);
        Ok(())
    }

    /// Get tracer version
    pub fn get_version(env: &Env) -> u32 {
        env.storage()
            .instance()
            .get(&VERSION)
            .unwrap_or(0)
    }

    // Private helper methods
    fn is_contract_registered(env: &Env, contract_id: &Address) -> bool {
        let registry: Map<Address, ContractInfo> = env
            .storage()
            .instance()
            .get(&REGISTRY)
            .unwrap_or_else(|| Map::new(env));
        
        registry.contains_key(contract_id)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::testutils::{Accounts as _, Ledger as _};

    #[test]
    fn test_initialize() {
        let env = Env::default();
        let contract_id = env.register_contract(None, ContraceTracer {});
        
        let admin = Accounts::new(&env);
        
        // Test initialization
        ContraceTracer::initialize(&env, admin.address());
        
        // Verify admin is set
        assert_eq!(ContraceTracer::get_admin(&env), admin.address());
        assert_eq!(ContraceTracer::get_version(&env), 1);
        assert_eq!(ContraceTracer::get_contract_count(&env), 0);
    }

    #[test]
    fn test_register_contract() {
        let env = Env::default();
        let contract_id = env.register_contract(None, ContraceTracer {});
        
        let admin = Accounts::new(&env);
        let target_contract = Accounts::new(&env);

        // Initialize
        ContraceTracer::initialize(&env, admin.address());

        // Test successful registration
        assert_eq!(
            ContraceTracer::register_contract(
                &env,
                target_contract.address(),
                String::from_str(&env, "Test Contract"),
                String::from_str(&env, "1.0.0"),
            ),
            Ok(())
        );

        // Verify contract is registered
        let contract_info = ContraceTracer::get_contract(&env, target_contract.address()).unwrap();
        assert_eq!(contract_info.contract_id, target_contract.address());
        assert_eq!(contract_info.name, String::from_str(&env, "Test Contract"));
        assert_eq!(contract_info.version, String::from_str(&env, "1.0.0"));
        assert_eq!(contract_info.owner, admin.address());
        assert_eq!(contract_info.trace_count, 0);

        // Test duplicate registration
        assert_eq!(
            ContraceTracer::register_contract(
                &env,
                target_contract.address(),
                String::from_str(&env, "Another Contract"),
                String::from_str(&env, "2.0.0"),
            ),
            Err(ContraceError::AlreadyRegistered)
        );
    }

    #[test]
    fn test_emit_trace() {
        let env = Env::default();
        let contract_id = env.register_contract(None, ContraceTracer {});
        
        let admin = Accounts::new(&env);
        let target_contract = Accounts::new(&env);

        // Initialize and register contract
        ContraceTracer::initialize(&env, admin.address());
        ContraceTracer::register_contract(
            &env,
            target_contract.address(),
            String::from_str(&env, "Test Contract"),
            String::from_str(&env, "1.0.0"),
        ).unwrap();

        // Test successful trace emission
        let mut payload = Map::new(&env);
        payload.set(
            String::from_str(&env, "amount"),
            String::from_str(&env, "100"),
        );
        payload.set(
            String::from_str(&env, "token"),
            String::from_str(&env, "XLM"),
        );

        assert_eq!(
            ContraceTracer::emit_trace(
                &env,
                target_contract.address(),
                String::from_str(&env, "TRANSFER"),
                payload,
            ),
            Ok(())
        );

        // Verify trace count increased
        let contract_info = ContraceTracer::get_contract(&env, target_contract.address()).unwrap();
        assert_eq!(contract_info.trace_count, 1);

        // Test emit from unregistered contract
        let unregistered_contract = Accounts::new(&env);
        assert_eq!(
            ContraceTracer::emit_trace(
                &env,
                unregistered_contract.address(),
                String::from_str(&env, "TRANSFER"),
                Map::new(&env),
            ),
            Err(ContraceError::NotRegistered)
        );
    }

    #[test]
    fn test_get_contract() {
        let env = Env::default();
        let contract_id = env.register_contract(None, ContraceTracer {});
        
        let admin = Accounts::new(&env);
        let target_contract = Accounts::new(&env);

        // Initialize
        ContraceTracer::initialize(&env, admin.address());

        // Test getting non-existent contract
        assert_eq!(
            ContraceTracer::get_contract(&env, target_contract.address()),
            Err(ContraceError::NotRegistered)
        );

        // Register contract
        ContraceTracer::register_contract(
            &env,
            target_contract.address(),
            String::from_str(&env, "Test Contract"),
            String::from_str(&env, "1.0.0"),
        ).unwrap();

        // Test getting existing contract
        let contract_info = ContraceTracer::get_contract(&env, target_contract.address()).unwrap();
        assert_eq!(contract_info.contract_id, target_contract.address());
        assert_eq!(contract_info.name, String::from_str(&env, "Test Contract"));
    }

    #[test]
    fn test_list_contracts() {
        let env = Env::default();
        let contract_id = env.register_contract(None, ContraceTracer {});
        
        let admin = Accounts::new(&env);
        let contract1 = Accounts::new(&env);
        let contract2 = Accounts::new(&env);

        // Initialize
        ContraceTracer::initialize(&env, admin.address());

        // Initially empty
        assert_eq!(ContraceTracer::list_contracts(&env).len(), 0);

        // Register contracts
        ContraceTracer::register_contract(
            &env,
            contract1.address(),
            String::from_str(&env, "Contract 1"),
            String::from_str(&env, "1.0.0"),
        ).unwrap();

        ContraceTracer::register_contract(
            &env,
            contract2.address(),
            String::from_str(&env, "Contract 2"),
            String::from_str(&env, "2.0.0"),
        ).unwrap();

        // Should have 2 contracts
        let contracts = ContraceTracer::list_contracts(&env);
        assert_eq!(contracts.len(), 2);
    }

    #[test]
    fn test_authorization() {
        let env = Env::default();
        let contract_id = env.register_contract(None, ContraceTracer {});
        
        let admin = Accounts::new(&env);
        let unauthorized_user = Accounts::new(&env);
        let target_contract = Accounts::new(&env);

        // Initialize and register contract as admin
        ContraceTracer::initialize(&env, admin.address());
        ContraceTracer::register_contract(
            &env,
            target_contract.address(),
            String::from_str(&env, "Test Contract"),
            String::from_str(&env, "1.0.0"),
        ).unwrap();

        // Switch to unauthorized user
        env.invoker().set_authorization(&unauthorized_user);

        // Test unauthorized trace emission
        assert_eq!(
            ContraceTracer::emit_trace(
                &env,
                target_contract.address(),
                String::from_str(&env, "TRANSFER"),
                Map::new(&env),
            ),
            Err(ContraceError::Unauthorized)
        );

        // Test unauthorized contract update
        assert_eq!(
            ContraceTracer::update_contract(
                &env,
                target_contract.address(),
                String::from_str(&env, "Updated Contract"),
                String::from_str(&env, "2.0.0"),
            ),
            Err(ContraceError::Unauthorized)
        );
    }

    #[test]
    fn test_validation() {
        let env = Env::default();
        let contract_id = env.register_contract(None, ContraceTracer {});
        
        let admin = Accounts::new(&env);
        let target_contract = Accounts::new(&env);

        // Initialize
        ContraceTracer::initialize(&env, admin.address());

        // Test empty name
        assert_eq!(
            ContraceTracer::register_contract(
                &env,
                target_contract.address(),
                String::from_str(&env, ""),
                String::from_str(&env, "1.0.0"),
            ),
            Err(ContraceError::InvalidPayload)
        );

        // Test empty version
        assert_eq!(
            ContraceTracer::register_contract(
                &env,
                target_contract.address(),
                String::from_str(&env, "Test Contract"),
                String::from_str(&env, ""),
            ),
            Err(ContraceError::InvalidPayload)
        );

        // Test name too long (65 characters)
        let long_name = String::from_str(&env, "a".repeat(65));
        assert_eq!(
            ContraceTracer::register_contract(
                &env,
                target_contract.address(),
                long_name,
                String::from_str(&env, "1.0.0"),
            ),
            Err(ContraceError::InvalidPayload)
        );
    }

    #[test]
    fn test_update_contract() {
        let env = Env::default();
        let contract_id = env.register_contract(None, ContraceTracer {});
        
        let admin = Accounts::new(&env);
        let target_contract = Accounts::new(&env);

        // Initialize and register contract
        ContraceTracer::initialize(&env, admin.address());
        ContraceTracer::register_contract(
            &env,
            target_contract.address(),
            String::from_str(&env, "Test Contract"),
            String::from_str(&env, "1.0.0"),
        ).unwrap();

        // Test successful update
        assert_eq!(
            ContraceTracer::update_contract(
                &env,
                target_contract.address(),
                String::from_str(&env, "Updated Contract"),
                String::from_str(&env, "2.0.0"),
            ),
            Ok(())
        );

        // Verify update
        let contract_info = ContraceTracer::get_contract(&env, target_contract.address()).unwrap();
        assert_eq!(contract_info.name, String::from_str(&env, "Updated Contract"));
        assert_eq!(contract_info.version, String::from_str(&env, "2.0.0"));
    }

    #[test]
    fn test_unregister_contract() {
        let env = Env::default();
        let contract_id = env.register_contract(None, ContraceTracer {});
        
        let admin = Accounts::new(&env);
        let target_contract = Accounts::new(&env);

        // Initialize and register contract
        ContraceTracer::initialize(&env, admin.address());
        ContraceTracer::register_contract(
            &env,
            target_contract.address(),
            String::from_str(&env, "Test Contract"),
            String::from_str(&env, "1.0.0"),
        ).unwrap();

        // Test successful unregistration
        assert_eq!(
            ContraceTracer::unregister_contract(&env, target_contract.address()),
            Ok(())
        );

        // Verify contract is gone
        assert_eq!(
            ContraceTracer::get_contract(&env, target_contract.address()),
            Err(ContraceError::NotRegistered)
        );
    }

    #[test]
    fn test_get_contracts_by_owner() {
        let env = Env::default();
        let contract_id = env.register_contract(None, ContraceTracer {});
        
        let admin = Accounts::new(&env);
        let other_user = Accounts::new(&env);
        let contract1 = Accounts::new(&env);
        let contract2 = Accounts::new(&env);
        let contract3 = Accounts::new(&env);

        // Initialize
        ContraceTracer::initialize(&env, admin.address());

        // Register contracts with different owners
        ContraceTracer::register_contract(
            &env,
            contract1.address(),
            String::from_str(&env, "Contract 1"),
            String::from_str(&env, "1.0.0"),
        ).unwrap();

        ContraceTracer::register_contract(
            &env,
            contract2.address(),
            String::from_str(&env, "Contract 2"),
            String::from_str(&env, "1.0.0"),
        ).unwrap();

        // Switch to other user and register contract
        env.invoker().set_authorization(&other_user);
        ContraceTracer::register_contract(
            &env,
            contract3.address(),
            String::from_str(&env, "Contract 3"),
            String::from_str(&env, "1.0.0"),
        ).unwrap();

        // Switch back to admin
        env.invoker().set_authorization(&admin);

        // Test getting contracts by owner
        let admin_contracts = ContraceTracer::get_contracts_by_owner(&env, admin.address());
        assert_eq!(admin_contracts.len(), 2);

        let other_contracts = ContraceTracer::get_contracts_by_owner(&env, other_user.address());
        assert_eq!(other_contracts.len(), 1);
    }

    #[test]
    fn test_contract_stats() {
        let env = Env::default();
        let contract_id = env.register_contract(None, ContraceTracer {});
        
        let admin = Accounts::new(&env);
        let target_contract = Accounts::new(&env);

        // Initialize and register contract
        ContraceTracer::initialize(&env, admin.address());
        ContraceTracer::register_contract(
            &env,
            target_contract.address(),
            String::from_str(&env, "Test Contract"),
            String::from_str(&env, "1.0.0"),
        ).unwrap();

        // Test stats
        let (registered_at, updated_at, trace_count) = ContraceTracer::get_contract_stats(&env, target_contract.address()).unwrap();
        assert_eq!(registered_at, updated_at);
        assert_eq!(trace_count, 0);

        // Emit a trace
        let mut payload = Map::new(&env);
        payload.set(String::from_str(&env, "test"), String::from_str(&env, "value"));
        ContraceTracer::emit_trace(&env, target_contract.address(), String::from_str(&env, "TEST"), payload).unwrap();

        // Stats should be updated
        let (registered_at, updated_at, trace_count) = ContraceTracer::get_contract_stats(&env, target_contract.address()).unwrap();
        assert_eq!(trace_count, 1);
        assert!(updated_at > registered_at);
    }

    #[test]
    fn test_pagination() {
        let env = Env::default();
        let contract_id = env.register_contract(None, ContraceTracer {});
        
        let admin = Accounts::new(&env);

        // Initialize
        ContraceTracer::initialize(&env, admin.address());

        // Register multiple contracts
        for i in 0..10 {
            let contract = Accounts::new(&env);
            ContraceTracer::register_contract(
                &env,
                contract.address(),
                String::from_str(&env, &format!("Contract {}", i)),
                String::from_str(&env, "1.0.0"),
            ).unwrap();
        }

        // Test pagination
        let page1 = ContraceTracer::list_contracts_paginated(&env, 0, 5);
        assert_eq!(page1.len(), 5);

        let page2 = ContraceTracer::list_contracts_paginated(&env, 5, 5);
        assert_eq!(page2.len(), 5);

        let page3 = ContraceTracer::list_contracts_paginated(&env, 10, 5);
        assert_eq!(page3.len(), 0);
    }
}
