#[cfg(test)]
mod tests {
    use soroban_sdk::{Address, Env, Symbol, Map, String};
    use crate::{ContraceTracer, TraceEvent, ContractTrace};

    #[test]
    fn test_initialize() {
        let env = Env::default();
        let admin = Address::generate(&env);
        
        ContraceTracer::initialize(env.clone(), admin.clone());
        
        // Verify admin is set
        let stored_admin: Address = env.storage().instance().get(&Symbol::short("ADMIN")).unwrap();
        assert_eq!(stored_admin, admin);
    }

    #[test]
    fn test_register_contract() {
        let env = Env::default();
        let admin = Address::generate(&env);
        let contract_id = Address::generate(&env);
        
        ContraceTracer::initialize(env.clone(), admin.clone());
        ContraceTracer::register_contract(env.clone(), contract_id.clone());
        
        // Verify contract is registered
        let trace = ContraceTracer::get_trace(env.clone(), contract_id.clone()).unwrap();
        assert_eq!(trace.contract_id, contract_id);
        assert_eq!(trace.total_events, 0);
        assert!(trace.active);
    }

    #[test]
    fn test_record_event() {
        let env = Env::default();
        let admin = Address::generate(&env);
        let contract_id = Address::generate(&env);
        
        ContraceTracer::initialize(env.clone(), admin.clone());
        ContraceTracer::register_contract(env.clone(), contract_id.clone());
        
        // Record an event
        let mut event_data = Map::new(&env);
        event_data.set(String::from_str(&env, "key1"), String::from_str(&env, "value1"));
        
        ContraceTracer::record_event(
            env.clone(),
            contract_id.clone(),
            String::from_str(&env, "test_event"),
            event_data,
        );
        
        // Verify event was recorded
        let events = ContraceTracer::get_events(env.clone(), contract_id.clone(), None);
        assert_eq!(events.len(), 1);
        
        let trace = ContraceTracer::get_trace(env.clone(), contract_id.clone()).unwrap();
        assert_eq!(trace.total_events, 1);
    }

    #[test]
    fn test_unregister_contract() {
        let env = Env::default();
        let admin = Address::generate(&env);
        let contract_id = Address::generate(&env);
        
        ContraceTracer::initialize(env.clone(), admin.clone());
        ContraceTracer::register_contract(env.clone(), contract_id.clone());
        ContraceTracer::unregister_contract(env.clone(), contract_id.clone());
        
        // Verify contract is inactive
        let trace = ContraceTracer::get_trace(env.clone(), contract_id.clone()).unwrap();
        assert!(!trace.active);
    }

    #[test]
    fn test_get_stats() {
        let env = Env::default();
        let admin = Address::generate(&env);
        let contract_id1 = Address::generate(&env);
        let contract_id2 = Address::generate(&env);
        
        ContraceTracer::initialize(env.clone(), admin.clone());
        ContraceTracer::register_contract(env.clone(), contract_id1.clone());
        ContraceTracer::register_contract(env.clone(), contract_id2.clone());
        
        let (total_contracts, total_events) = ContraceTracer::get_stats(env.clone());
        assert_eq!(total_contracts, 2);
        assert_eq!(total_events, 0);
        
        // Record some events
        let event_data = Map::new(&env);
        ContraceTracer::record_event(
            env.clone(),
            contract_id1.clone(),
            String::from_str(&env, "test_event"),
            event_data,
        );
        
        let (total_contracts, total_events) = ContraceTracer::get_stats(env.clone());
        assert_eq!(total_contracts, 2);
        assert_eq!(total_events, 1);
    }
}
