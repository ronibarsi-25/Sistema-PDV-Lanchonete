import type { Profile, UserRole } from '@/types/types';

export interface TelaDefinicao {
  path: string;
  label: string;
  descricao: string;
  grupo: 'Geral' | 'Lanchonete' | 'Lava-Jato' | 'Financeiro' | 'Cadastros' | 'Administração';
  adminOnly?: boolean;
}

export const TODAS_AS_TELAS: TelaDefinicao[] = [
  {
    path: '/dashboard',
    label: 'Dashboard Geral',
    descricao: 'Visão geral com faturamento, comandas e status do dia',
    grupo: 'Geral',
  },
  {
    path: '/pdv',
    label: 'PDV Unificado',
    descricao: 'Terminal de vendas ágil, frente de caixa e cupons térmicos',
    grupo: 'Geral',
  },
  {
    path: '/agenda',
    label: 'Agenda Google',
    descricao: 'Compromissos sincronizados com o Google Calendar',
    grupo: 'Geral',
  },
  {
    path: '/relatorios',
    label: 'Relatórios Gerenciais',
    descricao: 'Relatórios analíticos de vendas, compras, fluxo e cancelamentos',
    grupo: 'Geral',
  },
  {
    path: '/caixa',
    label: 'Caixa & Movimentações',
    descricao: 'Histórico de vendas, suprimentos, sangrias e fechamento de turno',
    grupo: 'Financeiro',
  },
  {
    path: '/crediario',
    label: 'Crediário / Fiado',
    descricao: 'Contas a prazo, parcelas a vencer e baixa de pagamentos',
    grupo: 'Financeiro',
  },
  {
    path: '/fluxo-caixa',
    label: 'Fluxo de Caixa',
    descricao: 'Lançamentos de receitas e despesas manuais do estabelecimento',
    grupo: 'Financeiro',
  },
  {
    path: '/mesas',
    label: 'Mesas & Atendimento',
    descricao: 'Gestão visual de mesas, abertura de comandas e pré-conta',
    grupo: 'Lanchonete',
  },
  {
    path: '/cozinha',
    label: 'Cozinha / KDS',
    descricao: 'Painel de pedidos em tempo real para a equipe da cozinha',
    grupo: 'Lanchonete',
  },
  {
    path: '/delivery',
    label: 'Tele-Entrega / Delivery',
    descricao: 'Controle de entregas, taxas e pedidos em rota',
    grupo: 'Lanchonete',
  },
  {
    path: '/reservas',
    label: 'Reservas de Mesas',
    descricao: 'Agendamento prévio de mesas na lanchonete',
    grupo: 'Lanchonete',
  },
  {
    path: '/lavajato',
    label: 'Fila Lava-Jato',
    descricao: 'Entrada de veículos avulsos, status de lavagem e serviços',
    grupo: 'Lava-Jato',
  },
  {
    path: '/convenios-lavajato',
    label: 'Convênios & Frotas',
    descricao: 'Gestão de frotas corporativas, faturamento e importação de planilhas',
    grupo: 'Lava-Jato',
  },
  {
    path: '/agendamentos-lavajato',
    label: 'Agendamentos LJ',
    descricao: 'Horários marcados para lavagens e estética veicular',
    grupo: 'Lava-Jato',
  },
  {
    path: '/produtos',
    label: 'Produtos & Cardápio',
    descricao: 'Cadastro e tabela de preços de lanches, bebidas e porções',
    grupo: 'Cadastros',
  },
  {
    path: '/servicos',
    label: 'Serviços de Lava-Jato',
    descricao: 'Cadastro de lavagens simples, completas, polimento e higienização',
    grupo: 'Cadastros',
  },
  {
    path: '/clientes',
    label: 'Clientes',
    descricao: 'Cadastro e consulta de clientes particulares',
    grupo: 'Cadastros',
  },
  {
    path: '/funcionarios',
    label: 'Funcionários',
    descricao: 'Cadastro de funcionários e cargos da empresa',
    grupo: 'Administração',
  },
  {
    path: '/backup',
    label: 'Backup & Exportação',
    descricao: 'Exportação completa de dados do sistema em Excel',
    grupo: 'Administração',
  },
  {
    path: '/configuracoes',
    label: 'Configurações do Sistema',
    descricao: 'Dados da empresa, impressoras térmicas e gestão de usuários',
    grupo: 'Administração',
  },
  {
    path: '/admin/usuarios',
    label: 'Gestão de Usuários & Permissões',
    descricao: 'Controle de operadores e permissões individuais por tela',
    grupo: 'Administração',
    adminOnly: true,
  },
];

/** Padrões por cargo quando o operador ainda não tem personalização individual */
export const TELAS_PADRAO_POR_ROLE: Record<UserRole, string[]> = {
  admin: TODAS_AS_TELAS.map((t) => t.path),
  lavajato: ['/dashboard', '/lavajato', '/convenios-lavajato', '/agendamentos-lavajato', '/servicos', '/agenda'],
  lanchonete: ['/dashboard', '/mesas', '/cozinha', '/delivery', '/reservas', '/produtos', '/agenda'],
  cozinha: ['/cozinha'],
  garcom: ['/mesas', '/delivery', '/reservas'],
  caixa: ['/dashboard', '/pdv', '/caixa', '/crediario', '/clientes'],
  financeiro: ['/dashboard', '/caixa', '/crediario', '/fluxo-caixa', '/relatorios'],
  user: ['/dashboard'],
};

/** Tela inicial padrão recomendada por cargo */
export const TELA_INICIAL_RECOMENDADA: Record<UserRole, string> = {
  admin: '/dashboard',
  lavajato: '/lavajato',
  lanchonete: '/mesas',
  cozinha: '/cozinha',
  garcom: '/mesas',
  caixa: '/pdv',
  financeiro: '/fluxo-caixa',
  user: '/dashboard',
};

/**
 * Retorna as rotas permitidas para o usuário atual.
 * Se o usuário for admin, tem acesso irrestrito a todas as rotas.
 * Se o usuário tiver um papel setorial específico (lavajato, lanchonete, caixa, etc.),
 * seu acesso é estritamente restrito às telas do seu setor por padrão ou personalização válida.
 */
export function obterTelasPermitidasDoUsuario(profile: Profile | null): string[] {
  if (!profile) return [];

  if (profile.role === 'admin') {
    return TODAS_AS_TELAS.map((t) => t.path);
  }

  // Setores estritos (RBAC rigoroso): não podem transitar para telas de outros setores
  if (profile.role === 'lavajato') {
    const permitidasLavajato = ['/dashboard', '/lavajato', '/convenios-lavajato', '/agendamentos-lavajato', '/servicos', '/agenda'];
    if (profile.telas_permitidas && Array.isArray(profile.telas_permitidas) && profile.telas_permitidas.length > 0) {
      return profile.telas_permitidas.filter(p => permitidasLavajato.includes(p));
    }
    return permitidasLavajato;
  }

  if (profile.role === 'lanchonete') {
    const permitidasLanchonete = ['/dashboard', '/mesas', '/cozinha', '/delivery', '/reservas', '/produtos', '/agenda'];
    if (profile.telas_permitidas && Array.isArray(profile.telas_permitidas) && profile.telas_permitidas.length > 0) {
      return profile.telas_permitidas.filter(p => permitidasLanchonete.includes(p));
    }
    return permitidasLanchonete;
  }

  if (profile.role === 'caixa') {
    const permitidasCaixa = ['/dashboard', '/pdv', '/caixa', '/crediario', '/clientes'];
    if (profile.telas_permitidas && Array.isArray(profile.telas_permitidas) && profile.telas_permitidas.length > 0) {
      return profile.telas_permitidas.filter(p => permitidasCaixa.includes(p));
    }
    return permitidasCaixa;
  }

  if (profile.role === 'financeiro') {
    const permitidasFinanceiro = ['/dashboard', '/caixa', '/crediario', '/fluxo-caixa', '/relatorios'];
    if (profile.telas_permitidas && Array.isArray(profile.telas_permitidas) && profile.telas_permitidas.length > 0) {
      return profile.telas_permitidas.filter(p => permitidasFinanceiro.includes(p));
    }
    return permitidasFinanceiro;
  }

  if (profile.role === 'cozinha') {
    return ['/cozinha'];
  }

  if (profile.role === 'garcom') {
    return ['/mesas', '/delivery', '/reservas'];
  }

  if (profile.telas_permitidas && Array.isArray(profile.telas_permitidas) && profile.telas_permitidas.length > 0) {
    // Garantir que não-administradores nunca acessem a tela de gestão de usuários
    return profile.telas_permitidas.filter((p) => p !== '/admin/usuarios');
  }

  return (TELAS_PADRAO_POR_ROLE[profile.role] || ['/dashboard']).filter((p) => p !== '/admin/usuarios');
}

/**
 * Retorna a tela inicial padrão para onde o usuário deve ir após o login
 */
export function obterTelaInicialPadrao(profile: Profile | null): string {
  if (!profile) return '/login';

  const permitidas = obterTelasPermitidasDoUsuario(profile);

  // Se o admin configurou uma tela inicial personalizada e ela é permitida
  if (profile.tela_inicial_padrao && permitidas.includes(profile.tela_inicial_padrao)) {
    return profile.tela_inicial_padrao;
  }

  // Se a recomendada pela role é permitida
  const recomendada = TELA_INICIAL_RECOMENDADA[profile.role];
  if (recomendada && permitidas.includes(recomendada)) {
    return recomendada;
  }

  // Primeira tela permitida
  if (permitidas.length > 0) {
    return permitidas[0];
  }

  return '/login';
}

/**
 * Valida se o usuário tem permissão para acessar determinado path
 */
export function usuarioTemPermissaoTela(profile: Profile | null, path: string): boolean {
  if (!profile) return false;
  if (profile.role === 'admin') return true;

  // Rotas sempre permitidas para quem está logado
  if (path === '/' || path === '/login' || path === '/registro') return true;

  const permitidas = obterTelasPermitidasDoUsuario(profile);

  // Normalizar path (ex: remover query params e trailing slash)
  const cleanPath = path.split('?')[0].replace(/\/$/, '') || '/';

  return permitidas.some((p) => {
    const cleanP = p.replace(/\/$/, '');
    return cleanPath === cleanP || cleanPath.startsWith(cleanP + '/');
  });
}
