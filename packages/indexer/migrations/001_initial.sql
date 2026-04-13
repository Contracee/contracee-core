-- Create events table for Soroban contract events
CREATE TABLE IF NOT EXISTS events (
    id SERIAL PRIMARY KEY,
    contract_id VARCHAR(56) NOT NULL,
    ledger BIGINT NOT NULL,
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
    event_type VARCHAR(255) NOT NULL,
    topics JSONB NOT NULL,
    data JSONB NOT NULL,
    transaction_hash VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create transactions table
CREATE TABLE IF NOT EXISTS transactions (
    id SERIAL PRIMARY KEY,
    hash VARCHAR(64) UNIQUE NOT NULL,
    ledger BIGINT NOT NULL,
    source_account VARCHAR(56) NOT NULL,
    fee BIGINT NOT NULL,
    status VARCHAR(20) NOT NULL,
    operations JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create contracts table for tracked contracts
CREATE TABLE IF NOT EXISTS contracts (
    id SERIAL PRIMARY KEY,
    contract_id VARCHAR(56) UNIQUE NOT NULL,
    first_ledger BIGINT NOT NULL,
    last_ledger BIGINT,
    total_events BIGINT DEFAULT 0,
    total_transactions BIGINT DEFAULT 0,
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create contract_state table for contract storage
CREATE TABLE IF NOT EXISTS contract_state (
    id SERIAL PRIMARY KEY,
    contract_id VARCHAR(56) NOT NULL,
    key TEXT NOT NULL,
    value JSONB NOT NULL,
    last_updated_ledger BIGINT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(contract_id, key)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_events_contract_id ON events(contract_id);
CREATE INDEX IF NOT EXISTS idx_events_ledger ON events(ledger);
CREATE INDEX IF NOT EXISTS idx_events_timestamp ON events(timestamp);
CREATE INDEX IF NOT EXISTS idx_events_transaction_hash ON events(transaction_hash);
CREATE INDEX IF NOT EXISTS idx_events_contract_ledger ON events(contract_id, ledger);

CREATE INDEX IF NOT EXISTS idx_transactions_hash ON transactions(hash);
CREATE INDEX IF NOT EXISTS idx_transactions_ledger ON transactions(ledger);
CREATE INDEX IF NOT EXISTS idx_transactions_source_account ON transactions(source_account);

CREATE INDEX IF NOT EXISTS idx_contracts_contract_id ON contracts(contract_id);
CREATE INDEX IF NOT EXISTS idx_contracts_active ON contracts(active);

CREATE INDEX IF NOT EXISTS idx_contract_state_contract_id ON contract_state(contract_id);
CREATE INDEX IF NOT EXISTS idx_contract_state_key ON contract_state(key);
CREATE INDEX IF NOT EXISTS idx_contract_state_last_updated_ledger ON contract_state(last_updated_ledger);

-- Create trigger to update updated_at columns
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply triggers to all tables
CREATE TRIGGER update_events_updated_at BEFORE UPDATE ON events
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transactions_updated_at BEFORE UPDATE ON transactions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_contracts_updated_at BEFORE UPDATE ON contracts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_contract_state_updated_at BEFORE UPDATE ON contract_state
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
