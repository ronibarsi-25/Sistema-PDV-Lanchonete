
-- =============================
-- TIPOS ENUM
-- =============================
CREATE TYPE public.user_role AS ENUM ('user', 'admin', 'garcom', 'cozinha', 'caixa', 'lavajato');
CREATE TYPE public.mesa_status AS ENUM ('livre', 'ocupada', 'reservada');
CREATE TYPE public.pedido_status AS ENUM ('aberto', 'enviado_cozinha', 'em_preparo', 'pronto', 'entregue', 'cancelado', 'pago');
CREATE TYPE public.delivery_status AS ENUM ('recebido', 'em_preparo', 'saiu_entrega', 'entregue', 'cancelado');
CREATE TYPE public.veiculo_status AS ENUM ('aguardando', 'em_atendimento', 'concluido', 'cancelado');
CREATE TYPE public.pagamento_forma AS ENUM ('dinheiro', 'cartao_debito', 'cartao_credito', 'pix', 'outro');
CREATE TYPE public.categoria_produto AS ENUM ('lanche', 'bebida', 'sobremesa', 'porcao', 'combo', 'outro');
CREATE TYPE public.tipo_servico AS ENUM ('lavagem_simples', 'lavagem_completa', 'polimento', 'higienizacao', 'outro');

-- =============================
-- PERFIS DE USUÁRIO
-- =============================
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text UNIQUE,
  email text,
  phone text,
  role public.user_role NOT NULL DEFAULT 'user',
  created_at timestamptz NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION get_user_role(uid uuid)
RETURNS public.user_role
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM profiles WHERE id = uid;
$$;

CREATE POLICY "Admins have full access to profiles" ON profiles
  FOR ALL TO authenticated USING (get_user_role(auth.uid()) = 'admin'::public.user_role);

CREATE POLICY "Users can view their own profile" ON profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile" ON profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id)
  WITH CHECK (role IS NOT DISTINCT FROM get_user_role(auth.uid()));

CREATE VIEW public_profiles AS SELECT id, username, role FROM profiles;

-- Trigger para sync de novos usuários
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, phone, role)
  VALUES (NEW.id, NEW.email, NEW.phone, 'user'::public.user_role);
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- =============================
-- CLIENTES
-- =============================
CREATE TABLE public.clientes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  telefone text,
  email text,
  endereco text,
  bairro text,
  cidade text,
  observacao text,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can manage clientes" ON clientes
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- =============================
-- PRODUTOS
-- =============================
CREATE TABLE public.produtos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  descricao text,
  categoria public.categoria_produto NOT NULL DEFAULT 'outro',
  custo numeric(10,2) NOT NULL DEFAULT 0,
  preco_venda numeric(10,2) NOT NULL DEFAULT 0,
  margem_lucro numeric(5,2) GENERATED ALWAYS AS (
    CASE WHEN preco_venda > 0 THEN ROUND(((preco_venda - custo) / preco_venda) * 100, 2) ELSE 0 END
  ) STORED,
  ativo boolean NOT NULL DEFAULT true,
  imagem_url text,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

ALTER TABLE public.produtos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can manage produtos" ON produtos
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- =============================
-- SERVIÇOS (LAVA-JATO)
-- =============================
CREATE TABLE public.servicos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  descricao text,
  tipo public.tipo_servico NOT NULL DEFAULT 'outro',
  custo numeric(10,2) NOT NULL DEFAULT 0,
  preco_venda numeric(10,2) NOT NULL DEFAULT 0,
  margem_lucro numeric(5,2) GENERATED ALWAYS AS (
    CASE WHEN preco_venda > 0 THEN ROUND(((preco_venda - custo) / preco_venda) * 100, 2) ELSE 0 END
  ) STORED,
  duracao_estimada_min integer DEFAULT 30,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

ALTER TABLE public.servicos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can manage servicos" ON servicos
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- =============================
-- MESAS
-- =============================
CREATE TABLE public.mesas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero integer NOT NULL UNIQUE,
  capacidade integer NOT NULL DEFAULT 4,
  status public.mesa_status NOT NULL DEFAULT 'livre',
  localizacao text,
  created_at timestamptz NOT NULL DEFAULT NOW()
);

ALTER TABLE public.mesas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can manage mesas" ON mesas
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- =============================
-- COMANDAS / PEDIDOS MESA
-- =============================
CREATE TABLE public.comandas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero serial,
  mesa_id uuid REFERENCES public.mesas(id),
  cliente_id uuid REFERENCES public.clientes(id),
  garcom_id uuid REFERENCES public.profiles(id),
  status public.pedido_status NOT NULL DEFAULT 'aberto',
  observacao text,
  total numeric(10,2) NOT NULL DEFAULT 0,
  forma_pagamento public.pagamento_forma,
  pago_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

ALTER TABLE public.comandas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can manage comandas" ON comandas
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- =============================
-- ITENS DA COMANDA
-- =============================
CREATE TABLE public.comanda_itens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comanda_id uuid NOT NULL REFERENCES public.comandas(id) ON DELETE CASCADE,
  produto_id uuid NOT NULL REFERENCES public.produtos(id),
  quantidade integer NOT NULL DEFAULT 1,
  preco_unitario numeric(10,2) NOT NULL,
  subtotal numeric(10,2) GENERATED ALWAYS AS (quantidade * preco_unitario) STORED,
  observacao text,
  status public.pedido_status NOT NULL DEFAULT 'enviado_cozinha',
  created_at timestamptz NOT NULL DEFAULT NOW()
);

ALTER TABLE public.comanda_itens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can manage comanda_itens" ON comanda_itens
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- =============================
-- PEDIDOS DELIVERY
-- =============================
CREATE TABLE public.delivery_pedidos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero serial,
  cliente_id uuid REFERENCES public.clientes(id),
  cliente_nome text NOT NULL,
  cliente_telefone text NOT NULL,
  endereco_entrega text NOT NULL,
  bairro text,
  cidade text,
  complemento text,
  status public.delivery_status NOT NULL DEFAULT 'recebido',
  observacao text,
  taxa_entrega numeric(10,2) NOT NULL DEFAULT 0,
  total numeric(10,2) NOT NULL DEFAULT 0,
  forma_pagamento public.pagamento_forma,
  entregador text,
  pago boolean NOT NULL DEFAULT false,
  pago_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

ALTER TABLE public.delivery_pedidos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can manage delivery_pedidos" ON delivery_pedidos
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- =============================
-- ITENS DO DELIVERY
-- =============================
CREATE TABLE public.delivery_itens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id uuid NOT NULL REFERENCES public.delivery_pedidos(id) ON DELETE CASCADE,
  produto_id uuid NOT NULL REFERENCES public.produtos(id),
  quantidade integer NOT NULL DEFAULT 1,
  preco_unitario numeric(10,2) NOT NULL,
  subtotal numeric(10,2) GENERATED ALWAYS AS (quantidade * preco_unitario) STORED,
  observacao text,
  created_at timestamptz NOT NULL DEFAULT NOW()
);

ALTER TABLE public.delivery_itens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can manage delivery_itens" ON delivery_itens
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- =============================
-- FILA DE VEÍCULOS - LAVA-JATO
-- =============================
CREATE TABLE public.fila_veiculos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  posicao serial,
  placa text NOT NULL,
  modelo text NOT NULL,
  cor text,
  cliente_id uuid REFERENCES public.clientes(id),
  cliente_nome text NOT NULL,
  cliente_telefone text,
  status public.veiculo_status NOT NULL DEFAULT 'aguardando',
  observacao text,
  total numeric(10,2) NOT NULL DEFAULT 0,
  forma_pagamento public.pagamento_forma,
  pago boolean NOT NULL DEFAULT false,
  pago_em timestamptz,
  iniciado_em timestamptz,
  concluido_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

ALTER TABLE public.fila_veiculos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can manage fila_veiculos" ON fila_veiculos
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- =============================
-- SERVIÇOS DO VEÍCULO
-- =============================
CREATE TABLE public.veiculo_servicos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  veiculo_id uuid NOT NULL REFERENCES public.fila_veiculos(id) ON DELETE CASCADE,
  servico_id uuid NOT NULL REFERENCES public.servicos(id),
  quantidade integer NOT NULL DEFAULT 1,
  preco_unitario numeric(10,2) NOT NULL,
  subtotal numeric(10,2) GENERATED ALWAYS AS (quantidade * preco_unitario) STORED,
  created_at timestamptz NOT NULL DEFAULT NOW()
);

ALTER TABLE public.veiculo_servicos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can manage veiculo_servicos" ON veiculo_servicos
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- =============================
-- VENDAS/CAIXA
-- =============================
CREATE TABLE public.vendas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo text NOT NULL CHECK (tipo IN ('comanda', 'delivery', 'lavajato')),
  referencia_id uuid NOT NULL,
  total numeric(10,2) NOT NULL,
  forma_pagamento public.pagamento_forma NOT NULL,
  operador_id uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT NOW()
);

ALTER TABLE public.vendas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can manage vendas" ON vendas
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- =============================
-- REALTIME
-- =============================
ALTER PUBLICATION supabase_realtime ADD TABLE public.comandas;
ALTER PUBLICATION supabase_realtime ADD TABLE public.comanda_itens;
ALTER PUBLICATION supabase_realtime ADD TABLE public.delivery_pedidos;
ALTER PUBLICATION supabase_realtime ADD TABLE public.fila_veiculos;
ALTER PUBLICATION supabase_realtime ADD TABLE public.mesas;

-- =============================
-- DADOS INICIAIS - MESAS
-- =============================
INSERT INTO public.mesas (numero, capacidade, localizacao) VALUES
(1, 4, 'Salão principal'),
(2, 4, 'Salão principal'),
(3, 4, 'Salão principal'),
(4, 4, 'Salão principal'),
(5, 6, 'Salão principal'),
(6, 6, 'Salão principal'),
(7, 2, 'Varanda'),
(8, 2, 'Varanda'),
(9, 4, 'Área externa'),
(10, 4, 'Área externa');

-- =============================
-- DADOS INICIAIS - PRODUTOS
-- =============================
INSERT INTO public.produtos (nome, descricao, categoria, custo, preco_venda, ativo) VALUES
('X-Burguer', 'Hambúrguer com queijo, alface e tomate', 'lanche', 8.50, 18.00, true),
('X-Bacon', 'Hambúrguer com bacon crocante e queijo', 'lanche', 10.00, 22.00, true),
('X-Tudo', 'Hambúrguer completo com ovo, bacon e queijo', 'lanche', 12.00, 26.00, true),
('Refrigerante Lata', 'Coca-Cola, Guaraná ou Fanta 350ml', 'bebida', 2.50, 6.00, true),
('Suco Natural', 'Laranja, limão ou maracujá 300ml', 'bebida', 3.00, 8.00, true),
('Água Mineral', 'Água mineral sem gás 500ml', 'bebida', 1.00, 3.00, true),
('Batata Frita', 'Porção de batata frita crocante 300g', 'porcao', 4.00, 14.00, true),
('Fritas com Bacon', 'Batata frita com bacon e queijo derretido', 'porcao', 5.50, 18.00, true),
('Combo X-Burguer', 'X-Burguer + Batata Frita + Refrigerante', 'combo', 15.00, 30.00, true),
('Pudim de Leite', 'Pudim caseiro de leite condensado', 'sobremesa', 4.00, 10.00, true),
('Milk-shake', 'Chocolate, baunilha ou morango 400ml', 'bebida', 5.00, 15.00, true),
('Salada de Frutas', 'Mix de frutas da estação com chantilly', 'sobremesa', 4.50, 12.00, true);

-- =============================
-- DADOS INICIAIS - SERVIÇOS
-- =============================
INSERT INTO public.servicos (nome, descricao, tipo, custo, preco_venda, duracao_estimada_min, ativo) VALUES
('Lavagem Simples', 'Lavagem externa com agua e sabão', 'lavagem_simples', 10.00, 25.00, 30, true),
('Lavagem Completa', 'Lavagem externa e interna completa', 'lavagem_completa', 18.00, 50.00, 60, true),
('Polimento', 'Polimento completo da lataria', 'polimento', 40.00, 120.00, 180, true),
('Higienização Interna', 'Limpeza completa do interior do veículo', 'higienizacao', 35.00, 100.00, 120, true),
('Lavagem + Polimento', 'Lavagem completa com polimento', 'outro', 55.00, 160.00, 240, true),
('Lavagem Moto', 'Lavagem completa de motocicleta', 'lavagem_simples', 8.00, 20.00, 30, true);
