import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/db/supabase';
import { useAuth } from '@/contexts/AuthContext';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  TableProperties, ChefHat, Bike, Car,
  ShoppingCart, Clock, CheckCircle, AlertCircle,
  TrendingUp, Users, UtensilsCrossed, Wrench,
  FileSpreadsheet, Store, BarChart3, CalendarClock,
  Calendar, Shield,
} from 'lucide-react';

interface DashboardStats {
  mesasOcupadas: number;
  mesasLivres: number;
  totalMesas: number;
  pedidosCozinha: number;
  pedidosDelivery: number;
  veiculosFila: number;
  veiculosAtendimento: number;
  agendamentosHoje: number;
  totalServicos: number;
  totalProdutos: number;
  vendasHoje: number;
  comandasAbertas: number;
}

const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { profile, temAcessoTela } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({
    mesasOcupadas: 0,
    mesasLivres: 0,
    totalMesas: 0,
    pedidosCozinha: 0,
    pedidosDelivery: 0,
    veiculosFila: 0,
    veiculosAtendimento: 0,
    agendamentosHoje: 0,
    totalServicos: 0,
    totalProdutos: 0,
    vendasHoje: 0,
    comandasAbertas: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
    // Realtime subscriptions
    const channel = supabase
      .channel('dashboard-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mesas' }, loadStats)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comandas' }, loadStats)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'delivery_pedidos' }, loadStats)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fila_veiculos' }, loadStats)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const loadStats = async () => {
    try {
      const hoje = new Date().toISOString().split('T')[0];
      const [mesasRes, comandasRes, deliveryRes, filaRes, vendasRes, servicosRes, produtosRes, agendRes] = await Promise.all([
        supabase.from('mesas').select('status'),
        supabase.from('comandas').select('status').in('status', ['aberto', 'enviado_cozinha', 'em_preparo', 'pronto']),
        supabase.from('delivery_pedidos').select('status').in('status', ['recebido', 'em_preparo', 'saiu_entrega']),
        supabase.from('fila_veiculos').select('status'),
        supabase.from('vendas').select('total').gte('created_at', hoje),
        supabase.from('servicos').select('id', { count: 'exact', head: true }),
        supabase.from('produtos').select('id', { count: 'exact', head: true }).eq('ativo', true),
        supabase.from('agendamentos_lavajato').select('id', { count: 'exact', head: true }).gte('data_hora', `${hoje}T00:00:00`).lte('data_hora', `${hoje}T23:59:59`),
      ]);

      const mesas = Array.isArray(mesasRes.data) ? mesasRes.data : [];
      const comandas = Array.isArray(comandasRes.data) ? comandasRes.data : [];
      const delivery = Array.isArray(deliveryRes.data) ? deliveryRes.data : [];
      const fila = Array.isArray(filaRes.data) ? filaRes.data : [];
      const vendas = Array.isArray(vendasRes.data) ? vendasRes.data : [];

      setStats({
        mesasOcupadas: mesas.filter(m => m.status === 'ocupada').length,
        mesasLivres: mesas.filter(m => m.status === 'livre').length,
        totalMesas: mesas.length,
        pedidosCozinha: comandas.filter(c => ['enviado_cozinha', 'em_preparo'].includes(c.status)).length,
        pedidosDelivery: delivery.length,
        veiculosFila: fila.filter(f => f.status === 'aguardando').length,
        veiculosAtendimento: fila.filter(f => f.status === 'em_atendimento').length,
        agendamentosHoje: agendRes.count || 0,
        totalServicos: servicosRes.count || 0,
        totalProdutos: produtosRes.count || 0,
        vendasHoje: vendas.reduce((sum, v) => sum + (v.total || 0), 0),
        comandasAbertas: comandas.length,
      });
    } catch (err) {
      console.error('Erro ao carregar stats:', err);
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    // Lanchonete
    {
      title: 'Mesas Ocupadas',
      value: `${stats.mesasOcupadas}/${stats.totalMesas}`,
      icon: TableProperties,
      color: 'text-primary',
      bg: 'bg-primary/10',
      path: '/mesas',
      badge: stats.mesasLivres > 0 ? `${stats.mesasLivres} livres` : 'Todas ocupadas',
      badgeVariant: stats.mesasLivres > 0 ? 'secondary' : 'destructive' as 'secondary' | 'destructive',
    },
    {
      title: 'Na Cozinha',
      value: stats.pedidosCozinha,
      icon: ChefHat,
      color: 'text-warning',
      bg: 'bg-warning/10',
      path: '/cozinha',
      badge: stats.pedidosCozinha > 0 ? 'Pendentes' : 'Em dia',
      badgeVariant: stats.pedidosCozinha > 0 ? 'outline' : 'secondary' as 'outline' | 'secondary',
    },
    {
      title: 'Delivery',
      value: stats.pedidosDelivery,
      icon: Bike,
      color: 'text-primary',
      bg: 'bg-primary/10',
      path: '/delivery',
      badge: stats.pedidosDelivery > 0 ? 'Em andamento' : 'Sem pedidos',
      badgeVariant: 'secondary' as 'secondary',
    },
    {
      title: 'Comandas Abertas',
      value: stats.comandasAbertas,
      icon: ShoppingCart,
      color: 'text-primary',
      bg: 'bg-primary/10',
      path: '/mesas',
      badge: stats.comandasAbertas > 0 ? 'Ativas' : 'Nenhuma',
      badgeVariant: 'secondary' as 'secondary',
    },
    {
      title: 'Produtos Ativos',
      value: stats.totalProdutos,
      icon: UtensilsCrossed,
      color: 'text-primary',
      bg: 'bg-primary/10',
      path: '/produtos',
      badge: 'Cardápio',
      badgeVariant: 'secondary' as 'secondary',
    },
    // Lava-Jato
    {
      title: 'Fila Lava-Jato',
      value: stats.veiculosFila,
      icon: Car,
      color: 'text-lavajato',
      bg: 'bg-lavajato/10',
      path: '/lavajato',
      badge: stats.veiculosFila > 0 ? `${stats.veiculosFila} aguardando` : 'Fila livre',
      badgeVariant: 'secondary' as 'secondary',
    },
    {
      title: 'Em Lavagem',
      value: stats.veiculosAtendimento,
      icon: Wrench,
      color: 'text-lavajato',
      bg: 'bg-lavajato/10',
      path: '/lavajato',
      badge: stats.veiculosAtendimento > 0 ? 'No box' : 'Nenhum',
      badgeVariant: 'secondary' as 'secondary',
    },
    {
      title: 'Serviços Cadastrados',
      value: stats.totalServicos,
      icon: Wrench,
      color: 'text-lavajato',
      bg: 'bg-lavajato/10',
      path: '/servicos',
      badge: 'Tabela de preços',
      badgeVariant: 'secondary' as 'secondary',
    },
    {
      title: 'Agendamentos Hoje',
      value: stats.agendamentosHoje,
      icon: CalendarClock,
      color: 'text-lavajato',
      bg: 'bg-lavajato/10',
      path: '/agendamentos-lavajato',
      badge: 'Hoje',
      badgeVariant: 'secondary' as 'secondary',
    },
    // Geral / Financeiro
    {
      title: 'Vendas Hoje',
      value: `R$ ${stats.vendasHoje.toFixed(2)}`,
      icon: TrendingUp,
      color: 'text-success',
      bg: 'bg-success/10',
      path: '/caixa',
      badge: 'Hoje',
      badgeVariant: 'secondary' as 'secondary',
    },
  ];

  const quickActions = [
    // Lanchonete
    { label: 'Mesas & Comandas', icon: TableProperties, path: '/mesas', color: 'bg-primary', desc: 'Gerenciar mesas e comandas' },
    { label: 'Cozinha / KDS', icon: ChefHat, path: '/cozinha', color: 'bg-warning', desc: 'Painel de pedidos da cozinha' },
    { label: 'Tele-Entrega', icon: Bike, path: '/delivery', color: 'bg-primary', desc: 'Controle de entregas em rota' },
    { label: 'Cardápio & Produtos', icon: UtensilsCrossed, path: '/produtos', color: 'bg-secondary', desc: 'Cardápio, porções e bebidas', textColor: 'text-secondary-foreground' },
    { label: 'Reservas de Mesas', icon: Calendar, path: '/reservas', color: 'bg-primary', desc: 'Agendamentos da lanchonete' },

    // Lava-Jato
    { label: 'Fila Lava-Jato', icon: Car, path: '/lavajato', color: 'bg-lavajato', desc: 'Entrada e lavagem de veículos' },
    { label: 'Serviços de Lava-Jato', icon: Wrench, path: '/servicos', color: 'bg-lavajato', desc: 'Tabela de preços e lavagens' },
    { label: 'Convênios & Planilhas', icon: FileSpreadsheet, path: '/convenios-lavajato', color: 'bg-primary', desc: 'Frotas e planilhas corporativas' },
    { label: 'Agendamentos LJ', icon: CalendarClock, path: '/agendamentos-lavajato', color: 'bg-lavajato', desc: 'Horários marcados de clientes' },

    // Geral / Admin
    { label: 'PDV Unificado', icon: Store, path: '/pdv', color: 'bg-primary', desc: 'Abertura, vendas rápidas e fechamento' },
    { label: 'Relatórios Gerenciais', icon: BarChart3, path: '/relatorios', color: 'bg-amber-500', desc: 'Vendas, compras, fluxo e cancelamentos' },
  ];

  const visibleStatCards = statCards.filter((card) => {
    if (profile?.role === 'lavajato') {
      return ['/lavajato', '/servicos', '/agendamentos-lavajato'].includes(card.path);
    }
    if (profile?.role === 'lanchonete') {
      return ['/mesas', '/cozinha', '/delivery', '/produtos'].includes(card.path);
    }
    if (profile?.role === 'caixa') {
      return card.path === '/caixa';
    }
    return temAcessoTela(card.path);
  });

  const visibleQuickActions = quickActions.filter((action) => {
    if (profile?.role === 'lavajato') {
      return ['/lavajato', '/convenios-lavajato', '/servicos', '/agendamentos-lavajato'].includes(action.path);
    }
    if (profile?.role === 'lanchonete') {
      return ['/mesas', '/cozinha', '/delivery', '/produtos', '/reservas'].includes(action.path);
    }
    if (profile?.role === 'caixa') {
      return ['/pdv', '/caixa'].includes(action.path);
    }
    return temAcessoTela(action.path);
  });

  const sectorBadgeInfo = {
    admin: { label: 'Administrador Geral', color: 'bg-primary/10 text-primary border-primary/30' },
    lavajato: { label: 'Setor: Lava-Jato', color: 'bg-cyan-500/10 text-cyan-500 border-cyan-500/30' },
    lanchonete: { label: 'Setor: Lanchonete', color: 'bg-amber-500/10 text-amber-500 border-amber-500/30' },
    caixa: { label: 'Setor: Caixa / PDV', color: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30' },
    financeiro: { label: 'Setor: Financeiro', color: 'bg-indigo-500/10 text-indigo-500 border-indigo-500/30' },
    cozinha: { label: 'Setor: Cozinha / KDS', color: 'bg-blue-500/10 text-blue-500 border-blue-500/30' },
    garcom: { label: 'Setor: Atendimento / Salão', color: 'bg-orange-500/10 text-orange-500 border-orange-500/30' },
    user: { label: 'Usuário Básico', color: 'bg-muted text-muted-foreground' },
  }[profile?.role || 'user'];

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* Boas-vindas */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/40 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-foreground text-balance">
                Olá, {profile?.username ?? 'usuário'}!
              </h2>
              {sectorBadgeInfo && (
                <Badge variant="outline" className={`text-xs ${sectorBadgeInfo.color}`}>
                  {sectorBadgeInfo.label}
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">
              {profile?.role === 'lavajato'
                ? 'Painel operacional exclusivo do Lava-Jato'
                : profile?.role === 'lanchonete'
                ? 'Painel operacional exclusivo da Lanchonete'
                : 'Resumo das operações em tempo real'}
            </p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
          {visibleStatCards.map((card) => {
            const Icon = card.icon;
            return (
              <Card
                key={card.title}
                className="h-full cursor-pointer hover:shadow-hover transition-shadow shadow-card"
                onClick={() => navigate(card.path)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className={`p-2 rounded-lg ${card.bg} shrink-0`}>
                      <Icon className={`w-4 h-4 ${card.color}`} />
                    </div>
                    <Badge variant={card.badgeVariant} className="text-xs shrink-0">{card.badge}</Badge>
                  </div>
                  <div className="mt-3">
                    <p className="text-2xl font-bold text-foreground">
                      {loading ? '—' : card.value}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5 text-balance">{card.title}</p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Ações rápidas */}
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-3">Acesso rápido</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {visibleQuickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Card
                  key={action.path}
                  className="h-full cursor-pointer hover:shadow-hover transition-shadow shadow-card"
                  onClick={() => navigate(action.path)}
                >
                  <CardContent className="p-4 flex flex-col items-center text-center gap-2">
                    <div className={`flex items-center justify-center w-10 h-10 rounded-xl ${action.color} shrink-0`}>
                      <Icon className={`w-5 h-5 ${action.textColor ?? 'text-white'}`} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{action.label}</p>
                      <p className="text-xs text-muted-foreground text-pretty">{action.desc}</p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

        {/* Status sistema */}
        <Card className="shadow-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-balance">Status do sistema</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              <div className="flex items-center gap-1.5 text-xs text-success">
                <CheckCircle className="w-3.5 h-3.5" />
                Banco de dados online
              </div>
              <div className="flex items-center gap-1.5 text-xs text-success">
                <CheckCircle className="w-3.5 h-3.5" />
                Sincronização em tempo real ativa
              </div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="w-3.5 h-3.5" />
                {new Date().toLocaleString('pt-BR')}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
};

export default DashboardPage;
