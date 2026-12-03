
-- 1. Permite referencia_id nulo (vendas avulsas não têm referência)
ALTER TABLE vendas ALTER COLUMN referencia_id DROP NOT NULL;

-- 2. Adiciona 'fiado' ao enum de formas de pagamento
ALTER TYPE pagamento_forma ADD VALUE IF NOT EXISTS 'fiado';
