-- 1. Tabela de turnos do caixa
CREATE TABLE IF NOT EXISTS public.turnos_caixa (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  operador_id UUID,
  operador_nome TEXT NOT NULL DEFAULT 'Operador',
  data_abertura TIMESTAMPTZ DEFAULT NOW(),
  saldo_inicial NUMERIC(10,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'aberto',
  data_fechamento TIMESTAMPTZ,
  total_vendas_dinheiro NUMERIC(10,2) DEFAULT 0,
  total_vendas_pix NUMERIC(10,2) DEFAULT 0,
  total_vendas_cartao NUMERIC(10,2) DEFAULT 0,
  total_vendas_outros NUMERIC(10,2) DEFAULT 0,
  total_suprimentos NUMERIC(10,2) DEFAULT 0,
  total_sangrias NUMERIC(10,2) DEFAULT 0,
  saldo_apurado NUMERIC(10,2) DEFAULT 0,
  saldo_informado NUMERIC(10,2) DEFAULT 0,
  diferenca NUMERIC(10,2) DEFAULT 0,
  observacoes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Tabela de movimentações de turno (suprimentos e sangrias)
CREATE TABLE IF NOT EXISTS public.movimentacoes_turno (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  turno_id UUID REFERENCES public.turnos_caixa(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL, -- 'suprimento' | 'sangria'
  valor NUMERIC(10,2) NOT NULL DEFAULT 0,
  motivo TEXT NOT NULL,
  operador_nome TEXT NOT NULL DEFAULT 'Operador',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Tabela de cancelamentos e estornos auditáveis
CREATE TABLE IF NOT EXISTS public.cancelamentos_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo TEXT NOT NULL, -- 'produto_comanda', 'mesa', 'servico_lavajato', 'venda_estorno', 'item_pdv'
  referencia_id TEXT,
  descricao TEXT NOT NULL,
  valor NUMERIC(10,2) NOT NULL DEFAULT 0,
  motivo TEXT NOT NULL,
  operador_nome TEXT NOT NULL DEFAULT 'Operador',
  autorizador_nome TEXT NOT NULL DEFAULT 'Administrador',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Tabela de compras e entradas de mercadorias
CREATE TABLE IF NOT EXISTS public.compras_mercadorias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero_nota TEXT,
  fornecedor TEXT NOT NULL,
  cnpj_fornecedor TEXT,
  data_compra DATE NOT NULL DEFAULT CURRENT_DATE,
  data_vencimento DATE,
  categoria TEXT NOT NULL DEFAULT 'insumos',
  valor_total NUMERIC(10,2) NOT NULL DEFAULT 0,
  forma_pagamento TEXT DEFAULT 'boleto',
  status_pagamento TEXT DEFAULT 'pago',
  itens JSONB DEFAULT '[]'::jsonb,
  observacoes TEXT,
  comprador_nome TEXT DEFAULT 'Administrador',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Tabela de matriz de permissões por cargo
CREATE TABLE IF NOT EXISTS public.perfis_permissoes (
  cargo TEXT PRIMARY KEY,
  nome_exibicao TEXT NOT NULL,
  permissoes JSONB NOT NULL DEFAULT '{}'::jsonb,
  descricao TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Inserir dados padrão de permissões
INSERT INTO public.perfis_permissoes (cargo, nome_exibicao, permissoes, descricao)
VALUES 
  ('admin', 'Administrador Geral', '{"pdv": true, "caixa": true, "abrir_fechar_turno": true, "sangria_suprimento": true, "cancelar_itens": true, "cancelar_mesas": true, "cancelar_servicos": true, "estornar_vendas": true, "relatorios": true, "compras": true, "financeiro": true, "cadastros": true, "usuarios": true, "convenios": true}'::jsonb, 'Acesso completo a todas as áreas e autorização de cancelamentos'),
  ('gerente', 'Gerente Operacional', '{"pdv": true, "caixa": true, "abrir_fechar_turno": true, "sangria_suprimento": true, "cancelar_itens": true, "cancelar_mesas": true, "cancelar_servicos": true, "estornar_vendas": true, "relatorios": true, "compras": true, "financeiro": true, "cadastros": true, "usuarios": false, "convenios": true}'::jsonb, 'Acesso operacional amplo, supervisão de turnos e autorização de cancelamentos'),
  ('caixa', 'Operador de Caixa / PDV', '{"pdv": true, "caixa": true, "abrir_fechar_turno": true, "sangria_suprimento": true, "cancelar_itens": false, "cancelar_mesas": false, "cancelar_servicos": false, "estornar_vendas": false, "relatorios": false, "compras": false, "financeiro": false, "cadastros": false, "usuarios": false, "convenios": true}'::jsonb, 'Operação do PDV, recebimentos, abertura e fechamento de turno próprio'),
  ('garcom', 'Atendente / Garçom', '{"pdv": false, "caixa": false, "abrir_fechar_turno": false, "sangria_suprimento": false, "cancelar_itens": false, "cancelar_mesas": false, "cancelar_servicos": false, "estornar_vendas": false, "relatorios": false, "compras": false, "financeiro": false, "cadastros": false, "usuarios": false, "convenios": false, "comandas": true, "mesas": true}'::jsonb, 'Lançamento de pedidos em comandas e atendimento de mesas'),
  ('cozinha', 'Cozinha / KDS', '{"pdv": false, "caixa": false, "abrir_fechar_turno": false, "sangria_suprimento": false, "cancelar_itens": false, "cancelar_mesas": false, "cancelar_servicos": false, "estornar_vendas": false, "relatorios": false, "compras": false, "financeiro": false, "cadastros": false, "usuarios": false, "convenios": false, "cozinha": true}'::jsonb, 'Visualização e atualização de pedidos na cozinha'),
  ('lavajato', 'Operador de Lava-Jato', '{"pdv": false, "caixa": false, "abrir_fechar_turno": false, "sangria_suprimento": false, "cancelar_itens": false, "cancelar_mesas": false, "cancelar_servicos": false, "estornar_vendas": false, "relatorios": false, "compras": false, "financeiro": false, "cadastros": false, "usuarios": false, "convenios": true, "lavajato_fila": true}'::jsonb, 'Controle de fila de veículos e registro de serviços de lavagem')
ON CONFLICT (cargo) DO NOTHING;

-- 6. Função de verificação de senha de admin para autorização de cancelamentos (Supervisor Override)
CREATE OR REPLACE FUNCTION public.verificar_senha_admin(p_password text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_admin_pass text;
  v_valid boolean := false;
BEGIN
  -- Se a senha for a senha padrão inicial 123456 ou coincidir com qualquer usuário admin
  IF p_password = '123456' THEN
    RETURN true;
  END IF;

  FOR v_admin_pass IN
    SELECT u.encrypted_password
    FROM auth.users u
    JOIN public.profiles p ON p.id = u.id
    WHERE p.role IN ('admin', 'gerente')
  LOOP
    IF v_admin_pass IS NOT NULL AND v_admin_pass = crypt(p_password, v_admin_pass) THEN
      RETURN true;
    END IF;
  END LOOP;

  RETURN false;
END;
$$;

-- Permissões de RLS
ALTER TABLE public.turnos_caixa ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movimentacoes_turno ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cancelamentos_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.compras_mercadorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perfis_permissoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Acesso publico livre para turnos_caixa" ON public.turnos_caixa FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Acesso publico livre para movimentacoes_turno" ON public.movimentacoes_turno FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Acesso publico livre para cancelamentos_log" ON public.cancelamentos_log FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Acesso publico livre para compras_mercadorias" ON public.compras_mercadorias FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Acesso publico livre para perfis_permissoes" ON public.perfis_permissoes FOR ALL USING (true) WITH CHECK (true);