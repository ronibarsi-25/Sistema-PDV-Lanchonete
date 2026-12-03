CREATE TABLE IF NOT EXISTS public.empresas_conveniadas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  cnpj text,
  telefone text,
  email text,
  responsavel text,
  endereco text,
  frota_tipo text DEFAULT 'mista',
  observacoes text,
  ativo boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.faturas_convenio (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.empresas_conveniadas(id) ON DELETE CASCADE,
  mes_referencia text NOT NULL,
  data_fechamento timestamptz DEFAULT now(),
  data_vencimento date,
  quantidade_lavagens integer NOT NULL DEFAULT 0,
  valor_total numeric(10,2) NOT NULL DEFAULT 0.00,
  status text NOT NULL DEFAULT 'pendente',
  data_pagamento timestamptz,
  forma_pagamento text,
  observacoes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.lavagens_frota (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.empresas_conveniadas(id) ON DELETE CASCADE,
  placa text NOT NULL,
  veiculo text NOT NULL,
  km integer,
  data_lavagem date NOT NULL DEFAULT CURRENT_DATE,
  hora_lavagem time DEFAULT CURRENT_TIME,
  valor numeric(10,2) NOT NULL DEFAULT 0.00,
  servico text NOT NULL,
  motorista_assinatura text,
  status_faturamento text NOT NULL DEFAULT 'pendente',
  mes_referencia text,
  fatura_id uuid REFERENCES public.faturas_convenio(id) ON DELETE SET NULL,
  observacoes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- RLS
ALTER TABLE public.empresas_conveniadas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faturas_convenio ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lavagens_frota ENABLE ROW LEVEL SECURITY;

-- Policies for empresas_conveniadas
CREATE POLICY "Permitir leitura de empresas_conveniadas" ON public.empresas_conveniadas FOR SELECT USING (true);
CREATE POLICY "Permitir insercao de empresas_conveniadas" ON public.empresas_conveniadas FOR INSERT WITH CHECK (true);
CREATE POLICY "Permitir atualizacao de empresas_conveniadas" ON public.empresas_conveniadas FOR UPDATE USING (true);
CREATE POLICY "Permitir exclusao de empresas_conveniadas" ON public.empresas_conveniadas FOR DELETE USING (true);

-- Policies for faturas_convenio
CREATE POLICY "Permitir leitura de faturas_convenio" ON public.faturas_convenio FOR SELECT USING (true);
CREATE POLICY "Permitir insercao de faturas_convenio" ON public.faturas_convenio FOR INSERT WITH CHECK (true);
CREATE POLICY "Permitir atualizacao de faturas_convenio" ON public.faturas_convenio FOR UPDATE USING (true);
CREATE POLICY "Permitir exclusao de faturas_convenio" ON public.faturas_convenio FOR DELETE USING (true);

-- Policies for lavagens_frota
CREATE POLICY "Permitir leitura de lavagens_frota" ON public.lavagens_frota FOR SELECT USING (true);
CREATE POLICY "Permitir insercao de lavagens_frota" ON public.lavagens_frota FOR INSERT WITH CHECK (true);
CREATE POLICY "Permitir atualizacao de lavagens_frota" ON public.lavagens_frota FOR UPDATE USING (true);
CREATE POLICY "Permitir exclusao de lavagens_frota" ON public.lavagens_frota FOR DELETE USING (true);

-- Seed initial corporate clients from user's spreadsheets
INSERT INTO public.empresas_conveniadas (nome, cnpj, frota_tipo, observacoes)
VALUES
  ('ATLAS ENGENHARIA', '00.315.757/0002-55', 'mista', 'Cliente conveniado cadastrado nas planilhas do Lava-Jato'),
  ('CAESAR VERTICAL LTDA', '09.189.605/0001-47', 'mista', 'Cliente conveniado cadastrado nas planilhas do Lava-Jato'),
  ('CONSOMINAS ENGENHARIA LTDA', '07.080.673/0001-48', 'mista', 'Cliente conveniado cadastrado nas planilhas do Lava-Jato'),
  ('COPASA - CONSORCIO CMT2 LESTE', '48.254.704/0001-17', 'mista', 'Cliente conveniado cadastrado nas planilhas do Lava-Jato'),
  ('FRANZEN', '02.004.496/0001-05', 'mista', 'Cliente conveniado cadastrado nas planilhas do Lava-Jato'),
  ('INFRA (CAMINHÃO)', NULL, 'caminhao', 'Frota pesada/caminhões - Infra'),
  ('INFRA (CARRO)', NULL, 'carro', 'Frota leve/carros - Infra'),
  ('JM CONTROLE DE LAVAGEM', NULL, 'mista', 'Cliente conveniado JM'),
  ('MCA', '05.451.102/0001-47', 'mista', 'Cliente conveniado MCA'),
  ('MORRO GRANDE (CAMINHÃO)', '66.336.223/0001-32', 'caminhao', 'Frota pesada/caminhões - Morro Grande'),
  ('MORRO GRANDE (CARRO)', '66.336.223/0001-32', 'carro', 'Frota leve/carros - Morro Grande'),
  ('PROJETELE ENGENHARIA LTDA', '71.164.560/0001-20', 'mista', 'Cliente conveniado Projetele'),
  ('RETA ENGENHARIA LTDA', '00.410.954/0001-72', 'mista', 'Cliente conveniado Reta Engenharia'),
  ('SINA URB', NULL, 'mista', 'Cliente conveniado Sina Urb'),
  ('SINARCO LTDA', NULL, 'mista', 'Cliente conveniado Sinarco'),
  ('VALENET', '05.684.180/0001-91', 'mista', 'Cliente conveniado Valenet')
ON CONFLICT DO NOTHING;