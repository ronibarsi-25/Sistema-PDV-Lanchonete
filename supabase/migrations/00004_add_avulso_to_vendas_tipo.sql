
ALTER TABLE vendas DROP CONSTRAINT vendas_tipo_check;
ALTER TABLE vendas ADD CONSTRAINT vendas_tipo_check
  CHECK (tipo = ANY (ARRAY['comanda','delivery','lavajato','avulso']));
