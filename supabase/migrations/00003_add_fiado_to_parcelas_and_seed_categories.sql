
-- Fix: add 'fiado' to crediario_parcelas.forma_pagamento constraint
ALTER TABLE crediario_parcelas
  DROP CONSTRAINT crediario_parcelas_forma_pagamento_check;

ALTER TABLE crediario_parcelas
  ADD CONSTRAINT crediario_parcelas_forma_pagamento_check
  CHECK (forma_pagamento IN ('dinheiro','cartao_credito','cartao_debito','pix','fiado','outro'));

-- Add missing default categories if not present
INSERT INTO financeiro_categorias (nome, tipo, icone)
SELECT nome, tipo, icone FROM (VALUES
  ('Crediário Recebido', 'receita', 'CreditCard'),
  ('Outras Receitas',    'receita', 'DollarSign')
) AS v(nome, tipo, icone)
WHERE NOT EXISTS (
  SELECT 1 FROM financeiro_categorias fc WHERE fc.nome = v.nome
);
