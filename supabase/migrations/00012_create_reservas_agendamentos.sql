
CREATE TABLE reservas_mesa (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mesa_id       uuid REFERENCES mesas(id) ON DELETE CASCADE,
  cliente_id    uuid REFERENCES clientes(id) ON DELETE SET NULL,
  cliente_nome  text,
  data_hora     timestamptz NOT NULL,
  pessoas       integer NOT NULL DEFAULT 2,
  observacao    text,
  status        text NOT NULL DEFAULT 'confirmada',
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE agendamentos_lavajato (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  veiculo_placa text NOT NULL,
  veiculo_modelo text,
  cliente_id    uuid REFERENCES clientes(id) ON DELETE SET NULL,
  cliente_nome  text,
  cliente_telefone text,
  data_hora     timestamptz NOT NULL,
  servicos      text[] NOT NULL DEFAULT '{}',
  observacao    text,
  status        text NOT NULL DEFAULT 'confirmado',
  created_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE reservas_mesa ENABLE ROW LEVEL SECURITY;
ALTER TABLE agendamentos_lavajato ENABLE ROW LEVEL SECURITY;

CREATE POLICY "autenticados podem tudo em reservas_mesa"
  ON reservas_mesa FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "autenticados podem tudo em agendamentos_lavajato"
  ON agendamentos_lavajato FOR ALL TO authenticated USING (true) WITH CHECK (true);
