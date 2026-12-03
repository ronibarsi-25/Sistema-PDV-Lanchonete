
-- Histórico de backups realizados
CREATE TABLE backup_historico (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at  timestamptz NOT NULL DEFAULT now(),
  modulos     text[]       NOT NULL,
  periodo_ini date,
  periodo_fim date,
  tamanho_kb  numeric,
  nome_arquivo text NOT NULL
);

ALTER TABLE backup_historico ENABLE ROW LEVEL SECURITY;
CREATE POLICY "autenticados podem tudo em backup_historico"
  ON backup_historico FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Configuração de agendamento de backup
CREATE TABLE backup_config (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL DEFAULT auth.uid(),
  ativo       boolean NOT NULL DEFAULT false,
  frequencia  text NOT NULL DEFAULT 'semanal' CHECK (frequencia IN ('diario','semanal')),
  modulos     text[] NOT NULL DEFAULT '{}',
  ultimo_backup timestamptz,
  proximo_backup timestamptz,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE backup_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "usuario ve propria config de backup"
  ON backup_config FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
