
CREATE TABLE empresa_config (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome_fantasia text,
  razao_social  text,
  cnpj          text,
  telefone      text,
  email         text,
  endereco      text,
  cidade        text,
  estado        text,
  cep           text,
  logo_url      text,
  updated_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE empresa_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "autenticados podem tudo em empresa_config"
  ON empresa_config FOR ALL TO authenticated USING (true) WITH CHECK (true);

INSERT INTO empresa_config (nome_fantasia, razao_social)
VALUES ('Minha Empresa', 'Minha Empresa LTDA');
