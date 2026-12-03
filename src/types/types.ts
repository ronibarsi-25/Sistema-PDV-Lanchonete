// Tipos principais do Sistema PDV Lanchonete & Lava-Jato

export type UserRole = 'user' | 'admin' | 'garcom' | 'cozinha' | 'caixa' | 'lavajato' | 'lanchonete' | 'financeiro';
export type MesaStatus = 'livre' | 'ocupada' | 'reservada';
export type PedidoStatus = 'aberto' | 'enviado_cozinha' | 'em_preparo' | 'pronto' | 'entregue' | 'cancelado' | 'pago';
export type DeliveryStatus = 'recebido' | 'em_preparo' | 'saiu_entrega' | 'entregue' | 'cancelado';
export type VeiculoStatus = 'aguardando' | 'em_atendimento' | 'concluido' | 'cancelado';
export type PagamentoForma = 'dinheiro' | 'cartao_debito' | 'cartao_credito' | 'pix' | 'fiado' | 'outro';
export type CategoriaProduto = 'lanche' | 'bebida' | 'sobremesa' | 'porcao' | 'combo' | 'outro';
export type TipoServico = 'lavagem_simples' | 'lavagem_completa' | 'polimento' | 'higienizacao' | 'outro';
export type CrediarioStatus = 'aberto' | 'quitado' | 'cancelado';
export type ParcelaStatus = 'pendente' | 'pago' | 'vencido';
export type LancamentoTipo = 'receita' | 'despesa';

export interface Profile {
  id: string;
  username: string | null;
  email: string | null;
  phone: string | null;
  role: UserRole;
  telas_permitidas?: string[] | null;
  tela_inicial_padrao?: string | null;
  created_at?: string;
}

export interface Cliente {
  id: string;
  nome: string;
  telefone: string | null;
  email: string | null;
  endereco: string | null;
  bairro: string | null;
  cidade: string | null;
  observacao: string | null;
  pontos: number;
  pontos_acumulados: number;
  created_at: string;
  updated_at: string;
}

export interface Produto {
  id: string;
  nome: string;
  descricao: string | null;
  categoria: CategoriaProduto;
  custo: number;
  preco_venda: number;
  margem_lucro: number;
  ativo: boolean;
  imagem_url: string | null;
  estoque: number;
  created_at: string;
  updated_at: string;
}

export interface Servico {
  id: string;
  nome: string;
  descricao: string | null;
  tipo: TipoServico;
  custo: number;
  preco_venda: number;
  margem_lucro: number;
  duracao_estimada_min: number | null;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Mesa {
  id: string;
  numero: number;
  capacidade: number;
  status: MesaStatus;
  localizacao: string | null;
  created_at: string;
}

export interface ComandaItem {
  id: string;
  comanda_id: string;
  produto_id: string;
  quantidade: number;
  preco_unitario: number;
  subtotal: number;
  observacao: string | null;
  status: PedidoStatus;
  created_at: string;
  produto?: Produto;
}

export interface Comanda {
  id: string;
  numero: number;
  mesa_id: string | null;
  cliente_id: string | null;
  garcom_id: string | null;
  status: PedidoStatus;
  observacao: string | null;
  total: number;
  forma_pagamento: PagamentoForma | null;
  pago_em: string | null;
  created_at: string;
  updated_at: string;
  mesa?: Mesa;
  cliente?: Cliente;
  garcom?: Profile;
  itens?: ComandaItem[];
}

export interface DeliveryItem {
  id: string;
  pedido_id: string;
  produto_id: string;
  quantidade: number;
  preco_unitario: number;
  subtotal: number;
  observacao: string | null;
  created_at: string;
  produto?: Produto;
}

export interface DeliveryPedido {
  id: string;
  numero: number;
  cliente_id: string | null;
  cliente_nome: string;
  cliente_telefone: string;
  endereco_entrega: string;
  bairro: string | null;
  cidade: string | null;
  complemento: string | null;
  status: DeliveryStatus;
  observacao: string | null;
  taxa_entrega: number;
  total: number;
  forma_pagamento: PagamentoForma | null;
  entregador: string | null;
  pago: boolean;
  pago_em: string | null;
  created_at: string;
  updated_at: string;
  cliente?: Cliente;
  itens?: DeliveryItem[];
}

export interface VeiculoServico {
  id: string;
  veiculo_id: string;
  servico_id: string;
  quantidade: number;
  preco_unitario: number;
  subtotal: number;
  created_at: string;
  servico?: Servico;
}

export interface FilaVeiculo {
  id: string;
  posicao: number;
  placa: string;
  modelo: string;
  cor: string | null;
  cliente_id: string | null;
  cliente_nome: string;
  cliente_telefone: string | null;
  status: VeiculoStatus;
  observacao: string | null;
  total: number;
  forma_pagamento: PagamentoForma | null;
  pago: boolean;
  pago_em: string | null;
  iniciado_em: string | null;
  concluido_em: string | null;
  created_at: string;
  updated_at: string;
  cliente?: Cliente;
  servicos?: VeiculoServico[];
}

export interface Venda {
  id: string;
  tipo: 'comanda' | 'delivery' | 'lavajato' | 'avulso';
  referencia_id: string;
  total: number;
  forma_pagamento: PagamentoForma;
  operador_id: string | null;
  observacao?: string | null;
  created_at: string;
  operador?: Profile;
}

// ── Crediário ──────────────────────────────────────────
export interface CrediarioParcela {
  id: string;
  crediario_id: string;
  numero: number;
  valor: number;
  vencimento: string;
  pago_em: string | null;
  status: ParcelaStatus;
  forma_pagamento: PagamentoForma | null;
  created_at: string;
}

export interface Crediario {
  id: string;
  cliente_id: string | null;
  cliente_nome: string;
  cliente_cpf: string | null;
  descricao: string;
  valor_total: number;
  num_parcelas: number;
  data_venda: string;
  status: CrediarioStatus;
  observacao: string | null;
  created_by: string | null;
  created_at: string;
  cliente?: { nome: string; telefone: string | null };
  parcelas?: CrediarioParcela[];
}

// ── Financeiro ─────────────────────────────────────────
export interface FinanceiroCategoria {
  id: string;
  nome: string;
  tipo: LancamentoTipo;
  icone: string | null;
}

export interface FinanceiroLancamento {
  id: string;
  tipo: LancamentoTipo;
  descricao: string;
  valor: number;
  categoria_id: string | null;
  data_competencia: string;
  data_pagamento: string | null;
  pago: boolean;
  observacao: string | null;
  created_by: string | null;
  created_at: string;
  categoria?: FinanceiroCategoria;
}

export interface BackupHistorico {
  id: string;
  created_at: string;
  modulos: string[];
  periodo_ini: string | null;
  periodo_fim: string | null;
  tamanho_kb: number | null;
  nome_arquivo: string;
}

export interface BackupConfig {
  id: string;
  user_id: string;
  ativo: boolean;
  frequencia: 'diario' | 'semanal';
  modulos: string[];
  ultimo_backup: string | null;
  proximo_backup: string | null;
  updated_at: string;
}

export interface EmpresaConfig {
  id: string;
  nome_fantasia: string | null;
  razao_social: string | null;
  cnpj: string | null;
  telefone: string | null;
  email: string | null;
  endereco: string | null;
  cidade: string | null;
  estado: string | null;
  cep: string | null;
  largura_bobina_padrao?: '80mm' | '58mm';
  mensagem_rodape?: string | null;
  logo_url?: string | null;
  updated_at?: string;
}

export interface Funcionario {
  id: string;
  nome: string;
  cargo: string;
  telefone: string | null;
  email: string | null;
  ativo: boolean;
  created_at: string;
}

export interface ReservaMesa {
  id: string;
  mesa_id: string | null;
  cliente_id: string | null;
  cliente_nome: string | null;
  data_hora: string;
  pessoas: number;
  observacao: string | null;
  status: string;
  google_event_id: string | null;
  created_at: string;
}

export interface AgendamentoLavaJato {
  id: string;
  veiculo_placa: string;
  veiculo_modelo: string | null;
  cliente_id: string | null;
  cliente_nome: string | null;
  cliente_telefone: string | null;
  data_hora: string;
  servicos: string[];
  observacao: string | null;
  status: string;
  google_event_id: string | null;
  created_at: string;
}

// ── Convênios & Frotas (Lava-Jato) ─────────────────────
export type StatusFaturamentoConvenio = 'pendente' | 'faturado' | 'pago' | 'cancelado';
export type TipoFrota = 'caminhao' | 'carro' | 'mista' | 'van' | 'moto' | 'outro';

export interface VeiculoAutorizado {
  placa: string;
  modelo: string;
}

export interface EmpresaConveniada {
  id: string;
  nome: string;
  cnpj: string | null;
  telefone: string | null;
  email: string | null;
  responsavel: string | null;
  endereco: string | null;
  frota_tipo: TipoFrota | string;
  observacoes: string | null;
  ativo: boolean;
  quantidade_veiculos?: number;
  desconto_percentual?: number;
  dia_fechamento?: number;
  prazo_pagamento_dias?: number;
  gestor_nome?: string | null;
  gestor_whatsapp?: string | null;
  gestor_email?: string | null;
  veiculos_autorizados?: VeiculoAutorizado[];
  created_at: string;
  updated_at: string;
  // Agregações opcionais
  total_lavagens?: number;
  total_valor?: number;
}

export interface FaturaConvenio {
  id: string;
  empresa_id: string;
  mes_referencia: string; // YYYY-MM
  data_fechamento: string;
  data_vencimento: string | null;
  quantidade_lavagens: number;
  valor_total: number;
  status: StatusFaturamentoConvenio;
  data_pagamento: string | null;
  forma_pagamento: string | null;
  observacoes: string | null;
  created_at: string;
  updated_at: string;
  empresa?: EmpresaConveniada;
}

export interface LavagemFrota {
  id: string;
  empresa_id: string;
  placa: string;
  veiculo: string;
  km: number | null;
  data_lavagem: string; // YYYY-MM-DD
  hora_lavagem?: string | null;
  valor: number;
  servico: string;
  motorista_assinatura: string | null;
  status_faturamento: StatusFaturamentoConvenio;
  mes_referencia: string | null;
  fatura_id: string | null;
  observacoes: string | null;
  created_at: string;
  updated_at: string;
  empresa?: EmpresaConveniada;
}

// ── Turnos & PDV ───────────────────────────────────────
export type StatusTurno = 'aberto' | 'fechado';
export type TipoMovimentacaoTurno = 'suprimento' | 'sangria';

export interface TurnoCaixa {
  id: string;
  operador_id: string | null;
  operador_nome: string;
  data_abertura: string;
  saldo_inicial: number;
  status: StatusTurno;
  data_fechamento: string | null;
  total_vendas_dinheiro: number;
  total_vendas_pix: number;
  total_vendas_cartao: number;
  total_vendas_outros: number;
  total_suprimentos: number;
  total_sangrias: number;
  saldo_apurado: number;
  saldo_informado: number;
  diferenca: number;
  observacoes: string | null;
  created_at: string;
}

export interface MovimentacaoTurno {
  id: string;
  turno_id: string;
  tipo: TipoMovimentacaoTurno;
  valor: number;
  motivo: string;
  operador_nome: string;
  created_at: string;
}

// ── Cancelamentos & Auditoria ──────────────────────────
export type TipoCancelamento = 'produto_comanda' | 'mesa' | 'servico_lavajato' | 'venda_estorno' | 'item_pdv';

export interface CancelamentoLog {
  id: string;
  tipo: TipoCancelamento;
  referencia_id: string | null;
  descricao: string;
  descricao_item?: string;
  valor: number;
  valor_item?: number;
  motivo: string;
  operador_nome: string;
  autorizador_nome: string;
  supervisor_nome?: string;
  autorizador_id?: string | null;
  created_at: string;
}

// ── Compras de Mercadorias / Insumos ───────────────────
export interface ItemCompra {
  nome: string;
  quantidade: number;
  unidade?: string;
  valor_unitario: number;
  valor_total: number;
}

export interface CompraMercadoria {
  id: string;
  numero_nota: string | null;
  fornecedor: string;
  fornecedor_nome?: string;
  cnpj_fornecedor: string | null;
  data_compra: string;
  data_vencimento: string | null;
  categoria: string;
  valor_total: number;
  forma_pagamento: string;
  status_pagamento: 'pago' | 'pendente';
  itens: ItemCompra[];
  observacoes: string | null;
  status?: string;
  comprador_nome?: string | null;
  created_at?: string;
}

// ── Perfis & Permissões Granulares ────────────────────
export interface PermissoesPerfil {
  pdv?: boolean;
  caixa?: boolean;
  abrir_fechar_turno?: boolean;
  sangria_suprimento?: boolean;
  cancelar_itens?: boolean;
  cancelar_mesas?: boolean;
  cancelar_servicos?: boolean;
  estornar_vendas?: boolean;
  relatorios?: boolean;
  compras?: boolean;
  financeiro?: boolean;
  cadastros?: boolean;
  usuarios?: boolean;
  convenios?: boolean;
  comandas?: boolean;
  mesas?: boolean;
  cozinha?: boolean;
  lavajato_fila?: boolean;
}

export interface PerfilPermissao {
  cargo: string;
  nome_exibicao: string;
  permissoes: PermissoesPerfil;
  descricao: string | null;
  updated_at?: string;
}


