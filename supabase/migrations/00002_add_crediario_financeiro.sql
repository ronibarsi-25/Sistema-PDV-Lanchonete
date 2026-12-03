
-- ─────────────────────────────────────────────
-- CREDIÁRIO
-- ─────────────────────────────────────────────
CREATE TABLE crediario (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id    uuid REFERENCES clientes(id) ON DELETE SET NULL,
  cliente_nome  text NOT NULL,
  cliente_cpf   text,
  descricao     text NOT NULL,
  valor_total   numeric(10,2) NOT NULL CHECK (valor_total > 0),
  num_parcelas  int NOT NULL DEFAULT 1 CHECK (num_parcelas >= 1),
  data_venda    date NOT NULL DEFAULT CURRENT_DATE,
  status        text NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto','quitado','cancelado')),
  observacao    text,
  created_by    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE crediario_parcelas (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  crediario_id    uuid NOT NULL REFERENCES crediario(id) ON DELETE CASCADE,
  numero          int NOT NULL,
  valor           numeric(10,2) NOT NULL CHECK (valor > 0),
  vencimento      date NOT NULL,
  pago_em         date,
  status          text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','pago','vencido')),
  forma_pagamento text CHECK (forma_pagamento IN ('dinheiro','cartao_credito','cartao_debito','pix','outro')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (crediario_id, numero)
);

-- ─────────────────────────────────────────────
-- FINANCEIRO — CATEGORIAS
-- ─────────────────────────────────────────────
CREATE TABLE financeiro_categorias (
  id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome  text NOT NULL UNIQUE,
  tipo  text NOT NULL CHECK (tipo IN ('receita','despesa')),
  icone text DEFAULT 'circle'
);

INSERT INTO financeiro_categorias (nome, tipo, icone) VALUES
  ('Vendas Lanchonete',  'receita',  'utensils'),
  ('Vendas Lava-Jato',   'receita',  'car-wash'),
  ('Outras Receitas',    'receita',  'plus-circle'),
  ('Ingredientes',       'despesa',  'shopping-basket'),
  ('Produtos de Limpeza','despesa',  'spray-can'),
  ('Aluguel',            'despesa',  'home'),
  ('Energia Elétrica',   'despesa',  'zap'),
  ('Água',               'despesa',  'droplets'),
  ('Salários',           'despesa',  'users'),
  ('Manutenção',         'despesa',  'wrench'),
  ('Impostos',           'despesa',  'landmark'),
  ('Outras Despesas',    'despesa',  'minus-circle');

-- ─────────────────────────────────────────────
-- FINANCEIRO — LANÇAMENTOS
-- ─────────────────────────────────────────────
CREATE TABLE financeiro_lancamentos (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo            text NOT NULL CHECK (tipo IN ('receita','despesa')),
  descricao       text NOT NULL,
  valor           numeric(10,2) NOT NULL CHECK (valor > 0),
  categoria_id    uuid REFERENCES financeiro_categorias(id) ON DELETE SET NULL,
  data_competencia date NOT NULL DEFAULT CURRENT_DATE,
  data_pagamento   date,
  pago            boolean NOT NULL DEFAULT false,
  observacao      text,
  created_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- ─────────────────────────────────────────────
-- ÍNDICES DE PERFORMANCE
-- ─────────────────────────────────────────────
CREATE INDEX idx_crediario_cliente      ON crediario(cliente_id);
CREATE INDEX idx_crediario_status       ON crediario(status);
CREATE INDEX idx_parcelas_crediario     ON crediario_parcelas(crediario_id);
CREATE INDEX idx_parcelas_vencimento    ON crediario_parcelas(vencimento);
CREATE INDEX idx_parcelas_status        ON crediario_parcelas(status);
CREATE INDEX idx_lancamentos_tipo       ON financeiro_lancamentos(tipo);
CREATE INDEX idx_lancamentos_competencia ON financeiro_lancamentos(data_competencia);

-- ─────────────────────────────────────────────
-- RLS — POLÍTICAS
-- ─────────────────────────────────────────────
ALTER TABLE crediario             ENABLE ROW LEVEL SECURITY;
ALTER TABLE crediario_parcelas    ENABLE ROW LEVEL SECURITY;
ALTER TABLE financeiro_categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE financeiro_lancamentos ENABLE ROW LEVEL SECURITY;

-- Usuários autenticados têm acesso total
CREATE POLICY "auth_all_crediario"             ON crediario             FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all_crediario_parcelas"    ON crediario_parcelas    FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_read_financeiro_categorias" ON financeiro_categorias FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth_all_financeiro_lancamentos" ON financeiro_lancamentos FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Admin pode gerenciar categorias
CREATE POLICY "admin_manage_categorias" ON financeiro_categorias
  FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );
