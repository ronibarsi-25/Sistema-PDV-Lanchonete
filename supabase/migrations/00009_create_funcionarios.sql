
CREATE TABLE funcionarios (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome        text NOT NULL,
  cargo       text NOT NULL DEFAULT 'atendente',
  telefone    text,
  email       text,
  ativo       boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE funcionarios ENABLE ROW LEVEL SECURITY;
CREATE POLICY "autenticados podem tudo em funcionarios"
  ON funcionarios FOR ALL TO authenticated USING (true) WITH CHECK (true);
