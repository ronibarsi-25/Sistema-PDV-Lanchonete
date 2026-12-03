
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS pontos numeric NOT NULL DEFAULT 0;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS pontos_acumulados numeric NOT NULL DEFAULT 0;
ALTER TABLE empresa_config ADD COLUMN IF NOT EXISTS pontos_por_real numeric NOT NULL DEFAULT 1;
