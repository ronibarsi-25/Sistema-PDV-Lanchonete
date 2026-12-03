import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/db/supabase';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import type { Venda, Produto, Servico, Cliente } from '@/types/types';
import {
  Receipt, TrendingUp, RefreshCw, DollarSign, ShoppingCart,
  Bike, Car, Plus, Minus, Trash2, CreditCard, X, Check,
  Building2, FileSpreadsheet, Eye, Printer, FileText, ExternalLink, ShieldAlert,
} from 'lucide-react';
import { AdminPasswordDialog } from '@/components/auth/AdminPasswordDialog';
import { ThermalReceiptModal, ThermalReceiptData } from '@/components/pdv/ThermalReceiptModal';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';
import ClienteInlineCadastro from '@/components/ClienteInlineCadastro';

// ── Tipos internos para venda avulsa ─────────────────────────────────────────
interface ItemCarrinho {
  id: string;
  nome: string;
  tipo: 'produto' | 'servico';
  preco: number;
  quantidade: number;
}

const formaLabels: Record<string, string> = {
  dinheiro: 'Dinheiro',
  cartao_debito: 'Cartão Débito',
  cartao_credito: 'Cartão Crédito',
  pix: 'PIX',
  fiado: 'Fiado/Crediário',
  outro: 'Outro',
};

const tipoConfig = {
  comanda: { label: 'Comanda', icon: ShoppingCart, className: 'bg-primary/10 text-primary' },
  delivery: { label: 'Delivery', icon: Bike, className: 'bg-warning/10 text-warning' },
  lavajato: { label: 'Lava-Jato', icon: Car, className: 'bg-lavajato/10 text-lavajato' },
  avulso: { label: 'Venda Avulsa', icon: Receipt, className: 'bg-success/10 text-success' },
};

const CaixaPage: React.FC = () => {
  const [vendas, setVendas] = useState<Venda[]>([]);
  const [loading, setLoading] = useState(false);
  const [filtroForma, setFiltroForma] = useState('all');
  const [filtroTipo, setFiltroTipo] = useState('all');
  const [periodo, setPeriodo] = useState('hoje');
  const [faturasMap, setFaturasMap] = useState<Record<string, any>>({});
  const [empresaConfig, setEmpresaConfig] = useState<any>(null);
  const [reciboModal, setReciboModal] = useState<any>(null);
  const [cancelVendaTarget, setCancelVendaTarget] = useState<Venda | null>(null);
  const [thermalData, setThermalData] = useState<ThermalReceiptData | null>(null);
  const [showThermalModal, setShowThermalModal] = useState(false);

  const executarEstornoVenda = async () => {
    if (!cancelVendaTarget) return;
    await supabase.from('financeiro_lancamentos').insert([{
      tipo: 'despesa',
      descricao: `Estorno de Venda #${cancelVendaTarget.id.slice(0, 8)} (${cancelVendaTarget.forma_pagamento.toUpperCase()})`,
      valor: cancelVendaTarget.total,
      data_competencia: new Date().toISOString().split('T')[0],
      data_pagamento: new Date().toISOString(),
      pago: true,
      observacao: `Estorno autorizado com senha de administrador`,
    }]);

    await supabase.from('vendas').delete().eq('id', cancelVendaTarget.id);
    toast.success('Venda estornada com sucesso e lançada no fluxo de caixa!');
    setCancelVendaTarget(null);
    await loadVendas();
  };

  // ── Venda Avulsa ─────────────────────────────────────────────────────────
  const [dialogAvulso, setDialogAvulso] = useState(false);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [carrinho, setCarrinho] = useState<ItemCarrinho[]>([]);
  const [abaAvulso, setAbaAvulso] = useState<'produto' | 'servico'>('produto');
  const [formaAvulso, setFormaAvulso] = useState('dinheiro');
  const [clienteAvulsoId, setClienteAvulsoId] = useState('');
  const [clienteAvulsoNome, setClienteAvulsoNome] = useState('');
  const [numParcelasAvulso, setNumParcelasAvulso] = useState('1');
  const [salvandoAvulso, setSalvandoAvulso] = useState(false);
  const [buscaAvulso, setBuscaAvulso] = useState('');

  const totalCarrinho = carrinho.reduce((s, i) => s + i.preco * i.quantidade, 0);

  const carregarCatalogo = async () => {
    const [p, s, c] = await Promise.all([
      supabase.from('produtos').select('*').eq('ativo', true).order('nome'),
      supabase.from('servicos').select('*').eq('ativo', true).order('nome'),
      supabase.from('clientes').select('*').order('nome'),
    ]);
    setProdutos(Array.isArray(p.data) ? p.data as Produto[] : []);
    setServicos(Array.isArray(s.data) ? s.data as Servico[] : []);
    setClientes(Array.isArray(c.data) ? c.data as Cliente[] : []);
  };

  const abrirAvulso = () => {
    setCarrinho([]);
    setAbaAvulso('produto');
    setFormaAvulso('dinheiro');
    setClienteAvulsoId('');
    setClienteAvulsoNome('');
    setNumParcelasAvulso('1');
    setBuscaAvulso('');
    carregarCatalogo();
    setDialogAvulso(true);
  };

  const adicionarItem = (item: Omit<ItemCarrinho, 'quantidade'>) => {
    setCarrinho(prev => {
      const exist = prev.find(c => c.id === item.id && c.tipo === item.tipo);
      if (exist) return prev.map(c => c.id === item.id && c.tipo === item.tipo ? { ...c, quantidade: c.quantidade + 1 } : c);
      return [...prev, { ...item, quantidade: 1 }];
    });
  };

  const alterarQtd = (id: string, tipo: 'produto' | 'servico', delta: number) => {
    setCarrinho(prev =>
      prev.map(c => c.id === id && c.tipo === tipo
        ? { ...c, quantidade: Math.max(1, c.quantidade + delta) }
        : c
      )
    );
  };

  const removerItem = (id: string, tipo: 'produto' | 'servico') => {
    setCarrinho(prev => prev.filter(c => !(c.id === id && c.tipo === tipo)));
  };

  const confirmarVendaAvulsa = async () => {
    if (carrinho.length === 0) { toast.error('Adicione itens ao carrinho'); return; }
    if (formaAvulso === 'fiado' && !clienteAvulsoId) {
      toast.error('Selecione um cliente cadastrado para fiado'); return;
    }
    setSalvandoAvulso(true);
    try {
      // Registrar venda
      const { error: vendaError } = await supabase.from('vendas').insert({
        tipo: 'avulso',
        total: totalCarrinho,
        forma_pagamento: formaAvulso,
        referencia_id: null,
      });
      if (vendaError) throw new Error(vendaError.message);

      // Baixa de estoque para produtos
      for (const item of carrinho) {
        if (item.tipo === 'produto') {
          await supabase.rpc('decrementar_estoque', {
            p_id: item.id,
            qtd: item.quantidade,
          });
        }
      }

      // Crediário automático
      if (formaAvulso === 'fiado') {
        const cliente = clientes.find(c => c.id === clienteAvulsoId);
        const nomeCliente = cliente?.nome ?? '';
        const nParcelas = parseInt(numParcelasAvulso) || 1;
        const itensDesc = carrinho.map(i => `${i.quantidade}x ${i.nome}`).join(', ');
        const { data: credData } = await supabase
          .from('crediario')
          .insert({
            cliente_id: clienteAvulsoId,
            cliente_nome: nomeCliente,
            descricao: `Venda Avulsa — ${itensDesc}`,
            valor_total: totalCarrinho,
            num_parcelas: nParcelas,
            data_venda: new Date().toISOString().split('T')[0],
          })
          .select()
          .maybeSingle();

        if (credData) {
          const valorParc = parseFloat((totalCarrinho / nParcelas).toFixed(2));
          const parcelas = Array.from({ length: nParcelas }, (_, i) => {
            const venc = new Date();
            venc.setMonth(venc.getMonth() + i + 1);
            return {
              crediario_id: credData.id,
              numero: i + 1,
              valor: i === nParcelas - 1
                ? parseFloat((totalCarrinho - valorParc * (nParcelas - 1)).toFixed(2))
                : valorParc,
              vencimento: venc.toISOString().split('T')[0],
              status: 'pendente',
            };
          });
          await supabase.from('crediario_parcelas').insert(parcelas);
          toast.success(`Crediário criado: ${nParcelas}x R$ ${valorParc.toFixed(2)}`);
        }
      }

      // Programa de fidelidade: adicionar pontos ao cliente
      if (clienteAvulsoId && formaAvulso !== 'fiado') {
        const { data: cfg } = await supabase.from('empresa_config').select('pontos_por_real').maybeSingle();
        const ptsPorReal = (cfg?.pontos_por_real as number) ?? 1;
        const pts = Math.floor(totalCarrinho * ptsPorReal);
        if (pts > 0) {
          await supabase.rpc('adicionar_pontos_cliente', {
            p_cliente_id: clienteAvulsoId,
            p_pontos: pts,
          });
        }
      }

      toast.success(`Venda avulsa registrada! Total: R$ ${totalCarrinho.toFixed(2)}`);
      setDialogAvulso(false);
      loadVendas();
    } catch (err: any) {
      toast.error('Erro ao registrar venda: ' + err.message);
    } finally {
      setSalvandoAvulso(false);
    }
  };

  const itensFiltrados = abaAvulso === 'produto'
    ? produtos.filter(p => p.nome.toLowerCase().includes(buscaAvulso.toLowerCase()))
    : servicos.filter(s => s.nome.toLowerCase().includes(buscaAvulso.toLowerCase()));

  useEffect(() => {
    loadVendas();
  }, [periodo]);

  const loadVendas = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('vendas')
        .select('*')
        .order('created_at', { ascending: false });

      const now = new Date();
      if (periodo === 'hoje') {
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
        query = query.gte('created_at', start);
      } else if (periodo === 'semana') {
        const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
        query = query.gte('created_at', start);
      } else if (periodo === 'mes') {
        const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
        query = query.gte('created_at', start);
      }

      const [vendasRes, faturasRes, configRes] = await Promise.all([
        query,
        supabase
          .from('faturas_convenio')
          .select('*, empresa:empresas_conveniadas(*), lavagens:lavagens_frota(*)'),
        supabase.from('empresa_config').select('*').maybeSingle(),
      ]);

      setVendas(Array.isArray(vendasRes.data) ? vendasRes.data : []);
      if (Array.isArray(faturasRes.data)) {
        const map: Record<string, any> = {};
        faturasRes.data.forEach((f) => {
          map[f.id] = f;
        });
        setFaturasMap(map);
      }
      if (configRes.data) {
        setEmpresaConfig(configRes.data);
      }
    } finally {
      setLoading(false);
    }
  };

  const isConvenioVenda = (v: Venda) => {
    return Boolean(
      (v.referencia_id && faturasMap[v.referencia_id]) ||
      (v.observacao && v.observacao.includes('Convênio'))
    );
  };

  const filtered = vendas.filter(v => {
    if (filtroForma !== 'all' && v.forma_pagamento !== filtroForma) return false;
    if (filtroTipo !== 'all') {
      if (filtroTipo === 'convenio') {
        if (!isConvenioVenda(v)) return false;
      } else if (filtroTipo === 'lavajato') {
        if (v.tipo !== 'lavajato' || isConvenioVenda(v)) return false;
      } else if (v.tipo !== filtroTipo) {
        return false;
      }
    }
    return true;
  });

  const totalGeral = filtered.reduce((s, v) => s + v.total, 0);
  const totalPorForma = filtered.reduce((acc, v) => {
    acc[v.forma_pagamento] = (acc[v.forma_pagamento] || 0) + v.total;
    return acc;
  }, {} as Record<string, number>);
  const totalPorTipo = filtered.reduce((acc, v) => {
    acc[v.tipo] = (acc[v.tipo] || 0) + v.total;
    return acc;
  }, {} as Record<string, number>);
  const totalConvenio = filtered.filter(isConvenioVenda).reduce((s, v) => s + v.total, 0);

  // --- Dados para gráfico: vendas por hora ---
  const dadosHora = Array.from({ length: 24 }, (_, h) => {
    const hora = `${String(h).padStart(2, '0')}h`;
    const total = filtered
      .filter(v => new Date(v.created_at).getHours() === h)
      .reduce((s, v) => s + v.total, 0);
    return { hora, total: parseFloat(total.toFixed(2)) };
  });

  // --- Dados para gráfico: comparativo lanchonete × lava-jato por dia ---
  const diasMap: Record<string, { dia: string; lanchonete: number; lavajato: number }> = {};
  filtered.forEach(v => {
    const d = new Date(v.created_at);
    const key = periodo === 'hoje'
      ? `${String(d.getHours()).padStart(2, '0')}h`
      : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    if (!diasMap[key]) diasMap[key] = { dia: key, lanchonete: 0, lavajato: 0 };
    if (v.tipo === 'lavajato') diasMap[key].lavajato += v.total;
    else diasMap[key].lanchonete += v.total;
  });
  // Para "hoje" garantir ordem cronológica por hora
  const dadosComparativo = Object.values(diasMap)
    .map(d => ({ ...d, lanchonete: parseFloat(d.lanchonete.toFixed(2)), lavajato: parseFloat(d.lavajato.toFixed(2)) }))
    .sort((a, b) => a.dia.localeCompare(b.dia));

  // Tooltip formatador
  const tooltipFormatter = (value: number) => `R$ ${value.toFixed(2)}`;

  return (
    <>
    <MainLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-balance">Caixa & Fechamentos</h2>
            <p className="text-sm text-muted-foreground">Resumo de vendas diárias e liquidações de convênios</p>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/convenios-lavajato">
              <Button variant="outline" size="sm" className="h-8 gap-1.5 border-primary/40 text-primary hover:bg-primary/10">
                <FileSpreadsheet className="w-4 h-4" />
                <span className="sr-only md:not-sr-only">Convênios & Frotas</span>
              </Button>
            </Link>
            <Button size="sm" onClick={abrirAvulso} className="h-8 gap-1.5">
              <Plus className="w-4 h-4" />
              <span className="sr-only md:not-sr-only">Nova Venda</span>
            </Button>
            <Button variant="outline" size="sm" onClick={loadVendas} disabled={loading}>
              <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
              <span className="sr-only md:not-sr-only ml-1">Atualizar</span>
            </Button>
          </div>
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap gap-2">
          <Select value={periodo} onValueChange={setPeriodo}>
            <SelectTrigger className="h-8 w-32 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="hoje">Hoje</SelectItem>
              <SelectItem value="semana">Últimos 7 dias</SelectItem>
              <SelectItem value="mes">Este mês</SelectItem>
              <SelectItem value="todos">Todos</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filtroTipo} onValueChange={setFiltroTipo}>
            <SelectTrigger className="h-8 w-44 text-xs">
              <SelectValue placeholder="Tipo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os tipos</SelectItem>
              <SelectItem value="convenio">Lava-Jato (Convênio)</SelectItem>
              <SelectItem value="lavajato">Lava-Jato Avulso</SelectItem>
              <SelectItem value="comanda">Comanda</SelectItem>
              <SelectItem value="delivery">Delivery</SelectItem>
              <SelectItem value="avulso">Venda Avulsa</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filtroForma} onValueChange={setFiltroForma}>
            <SelectTrigger className="h-8 w-40 text-xs">
              <SelectValue placeholder="Pagamento" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as formas</SelectItem>
              {Object.entries(formaLabels).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Skeleton de carregamento */}
        {loading && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 animate-fade-in">
            <div className="col-span-2 space-y-2">
              <Skeleton className="h-20 w-full" shimmer />
            </div>
            <Skeleton className="h-20 w-full" shimmer />
            <Skeleton className="h-20 w-full" shimmer />
            <Skeleton className="h-20 w-full" shimmer />
            <Skeleton className="h-20 w-full" shimmer />
            <Skeleton className="h-20 w-full" shimmer />
          </div>
        )}

        {/* Cards resumo */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="col-span-2 shadow-card card-lift">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-success/10">
                  <DollarSign className="w-5 h-5 text-success" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total do período</p>
                  <p className="text-2xl font-bold text-success">R$ {totalGeral.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground">{filtered.length} venda{filtered.length !== 1 ? 's' : ''}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          {Object.entries(tipoConfig).map(([tipo, cfg]) => {
            const Icon = cfg.icon;
            return (
              <Card key={tipo} className="shadow-card h-full card-lift">
                <CardContent className="p-3">
                  <div className={cn('inline-flex p-1.5 rounded-lg mb-2', cfg.className)}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <p className="text-xs text-muted-foreground">{cfg.label}</p>
                  <p className="text-lg font-bold">R$ {(totalPorTipo[tipo] || 0).toFixed(2)}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Por forma de pagamento */}
        <Card className="shadow-card card-lift">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-balance">Por forma de pagamento</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {Object.entries(formaLabels).map(([forma, label]) => {
                const valor = totalPorForma[forma] || 0;
                const pct = totalGeral > 0 ? ((valor / totalGeral) * 100).toFixed(0) : '0';
                return (
                  <div key={forma} className="text-center p-2 rounded-lg bg-muted/50">
                    <p className="text-xs text-muted-foreground mb-0.5">{label}</p>
                    <p className="text-base font-bold text-foreground">R$ {valor.toFixed(2)}</p>
                    <p className="text-xs text-muted-foreground">{pct}%</p>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Gráficos */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Vendas por hora */}
          <Card className="shadow-card card-lift">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-balance flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-primary" />
                Vendas por hora do dia
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="w-full min-w-0 overflow-hidden h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dadosHora} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                    <XAxis
                      dataKey="hora"
                      tick={{ fontSize: 10 }}
                      interval={2}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10 }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={v => `R$${v}`}
                    />
                    <Tooltip
                      formatter={tooltipFormatter}
                      labelFormatter={l => `Hora: ${l}`}
                      contentStyle={{ fontSize: 12 }}
                    />
                    <Bar dataKey="total" name="Total" radius={[3, 3, 0, 0]} className="fill-primary" fill="hsl(var(--primary))" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Comparativo lanchonete × lava-jato */}
          <Card className="shadow-card card-lift">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-balance flex items-center gap-1.5">
                <Car className="w-4 h-4 text-lavajato" />
                Lanchonete × Lava-Jato
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {dadosComparativo.length === 0 ? (
                <div className="flex items-center justify-center h-48 text-muted-foreground text-xs">
                  Sem dados no período
                </div>
              ) : (
                <div className="w-full min-w-0 overflow-hidden h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dadosComparativo} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                      <XAxis
                        dataKey="dia"
                        tick={{ fontSize: 10 }}
                        tickLine={false}
                        axisLine={false}
                        interval={dadosComparativo.length > 7 ? 1 : 0}
                      />
                      <YAxis
                        tick={{ fontSize: 10 }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={v => `R$${v}`}
                      />
                      <Tooltip
                        formatter={tooltipFormatter}
                        contentStyle={{ fontSize: 12 }}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
                        layout="horizontal"
                      />
                      <Bar dataKey="lanchonete" name="Lanchonete" radius={[3, 3, 0, 0]} fill="hsl(var(--primary))" />
                      <Bar dataKey="lavajato" name="Lava-Jato" radius={[3, 3, 0, 0]} fill="hsl(var(--lavajato))" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Histórico */}
        <Card className="shadow-card card-lift">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-balance">Histórico de vendas</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {filtered.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground">
                <Receipt className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Nenhuma venda no período</p>
              </div>
            ) : (
              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-max text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="text-left px-3 py-3 text-xs uppercase font-semibold text-muted-foreground whitespace-nowrap">Data/Hora</th>
                      <th className="text-left px-3 py-3 text-xs uppercase font-semibold text-muted-foreground whitespace-nowrap">Tipo</th>
                      <th className="text-left px-3 py-3 text-xs uppercase font-semibold text-muted-foreground whitespace-nowrap">Detalhes / Convênio</th>
                      <th className="text-left px-3 py-3 text-xs uppercase font-semibold text-muted-foreground whitespace-nowrap">Pagamento</th>
                      <th className="text-right px-3 py-3 text-xs uppercase font-semibold text-muted-foreground whitespace-nowrap">Total</th>
                      <th className="text-right px-3 py-3 text-xs uppercase font-semibold text-muted-foreground whitespace-nowrap">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(v => {
                      const ehConvenio = isConvenioVenda(v);
                      const fatura = v.referencia_id ? faturasMap[v.referencia_id] : null;
                      const cfg = tipoConfig[v.tipo as keyof typeof tipoConfig];
                      const Icon = cfg?.icon ?? Receipt;

                      return (
                        <tr key={v.id} className="border-b border-border hover:bg-muted/30">
                          <td className="px-3 py-3 text-xs text-muted-foreground whitespace-nowrap">
                            {new Date(v.created_at).toLocaleString('pt-BR')}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            {ehConvenio ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                                <Building2 className="w-3 h-3" />
                                Lava-Jato (Convênio)
                              </span>
                            ) : (
                              <span className={cn('inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded', cfg?.className)}>
                                <Icon className="w-3 h-3" />
                                {cfg?.label ?? v.tipo}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-xs">
                            {ehConvenio ? (
                              <div className="space-y-0.5">
                                <div className="font-semibold text-foreground flex items-center gap-1.5">
                                  <span>{fatura?.empresa?.nome || v.observacao?.replace('Fechamento Convênio Lava-Jato - ', '')?.split('(')[0] || 'Empresa Conveniada'}</span>
                                  {fatura?.mes_referencia && (
                                    <Badge variant="outline" className="text-[10px] font-mono">
                                      Ref: {fatura.mes_referencia}
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-[11px] text-muted-foreground">
                                  {fatura?.lavagens?.length
                                    ? `${fatura.lavagens.length} veículos faturados`
                                    : v.observacao || 'Liquidação de fechamento mensal'}
                                </p>
                              </div>
                            ) : (
                              <span className="text-muted-foreground text-xs">
                                {v.observacao || (v.tipo === 'comanda' ? 'Consumo na comanda' : v.tipo === 'delivery' ? 'Pedido para entrega' : 'Atendimento avulso')}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <Badge variant="outline" className="text-xs">{formaLabels[v.forma_pagamento] ?? v.forma_pagamento}</Badge>
                          </td>
                          <td className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                            R$ {v.total.toFixed(2)}
                          </td>
                          <td className="px-3 py-3 text-right whitespace-nowrap">
                            {ehConvenio ? (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs gap-1 border-primary/30 text-primary hover:bg-primary/10"
                                onClick={() => {
                                  if (fatura) {
                                    setReciboModal(fatura);
                                  } else {
                                    // Fatura reconstruída a partir de venda e observações
                                    setReciboModal({
                                      id: v.referencia_id || v.id,
                                      valor_total: v.total,
                                      forma_pagamento: v.forma_pagamento,
                                      data_pagamento: v.created_at.split('T')[0],
                                      mes_referencia: v.created_at.substring(0, 7),
                                      observacoes: v.observacao,
                                      empresa: {
                                        nome: v.observacao ? v.observacao.replace('Fechamento Convênio Lava-Jato - ', '').split('(')[0].trim() : 'Empresa Conveniada',
                                      },
                                      lavagens: [],
                                    });
                                  }
                                }}
                              >
                                <Receipt className="w-3.5 h-3.5" />
                                Ver Recibo
                              </Button>
                            ) : (
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 text-xs text-muted-foreground hover:text-foreground gap-1 px-1.5"
                                  title="Imprimir cupom térmico (80mm/58mm)"
                                  onClick={() => {
                                    setThermalData({
                                      tipo: 'venda',
                                      titulo: 'COMPROVANTE DE VENDA',
                                      codigoIdentificador: v.id.slice(0, 8).toUpperCase(),
                                      dataHora: new Date(v.created_at).toLocaleString('pt-BR'),
                                      operadorNome: v.operador?.username || 'Caixa',
                                      total: v.total,
                                      formaPagamento: formaLabels[v.forma_pagamento] || v.forma_pagamento,
                                      observacoes: v.observacao || undefined,
                                    });
                                    setShowThermalModal(true);
                                  }}
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 text-xs text-destructive hover:bg-destructive/10 gap-1 px-1.5"
                                  onClick={() => setCancelVendaTarget(v)}
                                  title="Estornar venda com senha de administrador"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-border bg-muted/50">
                      <td colSpan={4} className="px-3 py-3 text-sm font-bold">Total</td>
                      <td className="px-3 py-3 text-right text-sm font-bold text-success">R$ {totalGeral.toFixed(2)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>

    {/* ── Modal Venda Avulsa ──────────────────────────────────────────────── */}
    <Dialog open={dialogAvulso} onOpenChange={setDialogAvulso}>
      <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-2xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-primary" />
            Nova Venda Avulsa
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col md:flex-row gap-4">
          {/* Catálogo */}
          <div className="flex-1 min-w-0 space-y-3">
            {/* Tabs produto/serviço */}
            <div className="flex gap-1 p-1 bg-muted rounded-lg">
              {(['produto', 'servico'] as const).map(t => (
                <button
                  key={t}
                  onClick={() => { setAbaAvulso(t); setBuscaAvulso(''); }}
                  className={cn(
                    'flex-1 py-1.5 rounded-md text-xs font-medium transition-colors',
                    abaAvulso === t ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {t === 'produto' ? '🍔 Produtos' : '🚗 Serviços'}
                </button>
              ))}
            </div>

            {/* Busca */}
            <Input
              placeholder={`Buscar ${abaAvulso === 'produto' ? 'produto' : 'serviço'}...`}
              value={buscaAvulso}
              onChange={e => setBuscaAvulso(e.target.value)}
              className="h-8 text-xs"
            />

            {/* Lista de itens */}
            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
              {itensFiltrados.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">Nenhum item encontrado</p>
              ) : itensFiltrados.map(item => (
                <button
                  key={item.id}
                  onClick={() => adicionarItem({ id: item.id, nome: item.nome, tipo: abaAvulso, preco: item.preco_venda })}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-border hover:border-primary/50 hover:bg-primary/5 transition-colors text-left"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{item.nome}</p>
                    {item.descricao && (
                      <p className="text-xs text-muted-foreground truncate">{item.descricao}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-bold text-primary">R$ {item.preco_venda.toFixed(2)}</span>
                    <Plus className="w-4 h-4 text-primary" />
                  </div>
                </button>
              ))}
            </div>
          </div>

          <Separator orientation="vertical" className="hidden md:block h-auto" />
          <Separator className="md:hidden" />

          {/* Carrinho + pagamento */}
          <div className="flex-1 min-w-0 space-y-3">
            <p className="text-sm font-semibold">Carrinho</p>

            {carrinho.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-6 text-muted-foreground">
                <ShoppingCart className="w-8 h-8 mb-2 opacity-30" />
                <p className="text-xs">Nenhum item adicionado</p>
              </div>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {carrinho.map(item => (
                  <div key={`${item.tipo}-${item.id}`} className="flex items-center gap-2 p-2 rounded-lg bg-muted/40">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">{item.nome}</p>
                      <p className="text-xs text-muted-foreground">
                        R$ {item.preco.toFixed(2)} × {item.quantidade} = R$ {(item.preco * item.quantidade).toFixed(2)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => alterarQtd(item.id, item.tipo, -1)}
                        className="w-6 h-6 rounded border border-border flex items-center justify-center hover:bg-muted"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-xs font-bold w-5 text-center">{item.quantidade}</span>
                      <button
                        onClick={() => alterarQtd(item.id, item.tipo, 1)}
                        className="w-6 h-6 rounded border border-border flex items-center justify-center hover:bg-muted"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => removerItem(item.id, item.tipo)}
                        className="w-6 h-6 rounded flex items-center justify-center text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Total */}
            <div className="flex items-center justify-between pt-1 border-t border-border">
              <span className="text-sm font-semibold">Total</span>
              <span className="text-lg font-bold text-primary">R$ {totalCarrinho.toFixed(2)}</span>
            </div>

            {/* Forma de pagamento */}
            <div className="space-y-1.5">
              <Label className="text-xs">Forma de pagamento</Label>
              <div className="grid grid-cols-3 gap-1.5">
                {Object.entries(formaLabels).map(([k, v]) => (
                  <button
                    key={k}
                    onClick={() => setFormaAvulso(k)}
                    className={cn(
                      'py-2 px-1 rounded-lg text-xs font-medium border transition-colors',
                      formaAvulso === k
                        ? k === 'fiado'
                          ? 'bg-warning/15 border-warning/50 text-warning'
                          : 'bg-primary/15 border-primary/50 text-primary'
                        : 'border-border text-muted-foreground hover:bg-muted'
                    )}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            {/* Campos extra para fiado */}
            {formaAvulso === 'fiado' && (
              <div className="space-y-2 p-3 rounded-lg border border-warning/30 bg-warning/5">
                <p className="text-xs font-medium text-warning flex items-center gap-1">
                  <CreditCard className="w-3.5 h-3.5" /> Crediário
                </p>
                <div className="space-y-1.5">
                  <Label className="text-xs">Cliente *</Label>
                  {clientes.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Nenhum cliente cadastrado. Cadastre abaixo.</p>
                  ) : (
                    <Select value={clienteAvulsoId} onValueChange={v => {
                      setClienteAvulsoId(v);
                      const c = clientes.find(cl => cl.id === v);
                      if (c) setClienteAvulsoNome(c.nome);
                      else setClienteAvulsoNome('');
                    }}>
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Selecionar..." />
                      </SelectTrigger>
                      <SelectContent>
                        {clientes.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  )}
                </div>

                <ClienteInlineCadastro
                  onClienteCriado={(c) => {
                    setClientes(prev => [...prev, c].sort((a, b) => a.nome.localeCompare(b.nome)));
                    setClienteAvulsoId(c.id);
                    setClienteAvulsoNome(c.nome);
                  }}
                />

                <div className="space-y-1.5">
                  <Label className="text-xs">Parcelas</Label>
                  <Select value={numParcelasAvulso} onValueChange={setNumParcelasAvulso}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[1,2,3,4,5,6].map(n => (
                        <SelectItem key={n} value={String(n)}>
                          {n}x de R$ {totalCarrinho > 0 ? (totalCarrinho / n).toFixed(2) : '0,00'}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {/* Botões finais */}
            <div className="flex gap-2 pt-1">
              <Button variant="outline" className="flex-1" onClick={() => setDialogAvulso(false)}>
                <X className="w-4 h-4 mr-1" /> Cancelar
              </Button>
              <Button
                className="flex-1"
                disabled={carrinho.length === 0 || salvandoAvulso || (formaAvulso === 'fiado' && !clienteAvulsoId)}
                onClick={confirmarVendaAvulsa}
              >
                <Check className="w-4 h-4 mr-1" />
                {salvandoAvulso ? 'Salvando...' : 'Finalizar'}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
    {/* ── Modal Recibo de Liquidação de Convênio ───────────────────────────── */}
    <Dialog open={Boolean(reciboModal)} onOpenChange={(open) => !open && setReciboModal(null)}>
      <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-primary" />
            Recibo de Quitação de Convênio
          </DialogTitle>
        </DialogHeader>

        {reciboModal && (
          <div className="space-y-4 text-sm" id="recibo-caixa-imprimir">
            {/* Cabeçalho do Recibo */}
            <div className="text-center border-b pb-3 space-y-1">
              <h3 className="font-bold text-base text-foreground uppercase tracking-wide">
                {empresaConfig?.nome_fantasia || 'LAVA-JATO & CONVÊNIOS'}
              </h3>
              <p className="text-xs text-muted-foreground">
                {empresaConfig?.razao_social || 'AUTO TRUK R.O LTDA'}
              </p>
              {empresaConfig?.cnpj && (
                <p className="text-xs font-mono text-muted-foreground">
                  CNPJ: {empresaConfig.cnpj}
                </p>
              )}
              <div className="pt-2">
                <Badge variant="outline" className="text-xs font-mono border-primary/40 text-primary">
                  FATURA / RECIBO #{String(reciboModal.id).slice(0, 8).toUpperCase()}
                </Badge>
              </div>
            </div>

            {/* Informações da Empresa Conveniada */}
            <div className="bg-muted/40 p-3 rounded-lg border text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Cliente / Conveniada:</span>
                <span className="font-bold text-foreground uppercase">{reciboModal.empresa?.nome || 'Cliente Corporativo'}</span>
              </div>
              {reciboModal.empresa?.cnpj && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">CNPJ:</span>
                  <span className="font-mono">{reciboModal.empresa.cnpj}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Mês de Referência:</span>
                <span className="font-semibold">{reciboModal.mes_referencia || 'Período Fechado'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Data da Liquidação:</span>
                <span>{reciboModal.data_pagamento ? new Date(reciboModal.data_pagamento + 'T12:00:00').toLocaleDateString('pt-BR') : new Date().toLocaleDateString('pt-BR')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Forma de Pagamento:</span>
                <Badge variant="secondary" className="text-[10px] uppercase font-semibold">
                  {formaLabels[reciboModal.forma_pagamento] || reciboModal.forma_pagamento}
                </Badge>
              </div>
            </div>

            {/* Lista Resumida de Veículos */}
            {Array.isArray(reciboModal.lavagens) && reciboModal.lavagens.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-muted-foreground uppercase">
                  Veículos Atendidos no Fechamento ({reciboModal.lavagens.length})
                </p>
                <div className="border rounded overflow-hidden max-h-44 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/60 border-b">
                      <tr>
                        <th className="py-1 px-2 text-left font-semibold">Data</th>
                        <th className="py-1 px-2 text-left font-semibold">Placa</th>
                        <th className="py-1 px-2 text-left font-semibold">Veículo</th>
                        <th className="py-1 px-2 text-right font-semibold">Valor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {reciboModal.lavagens.map((lav: any, i: number) => (
                        <tr key={i} className="hover:bg-muted/20">
                          <td className="py-1 px-2 font-mono">{lav.data_lavagem ? new Date(lav.data_lavagem + 'T12:00:00').toLocaleDateString('pt-BR') : '-'}</td>
                          <td className="py-1 px-2 font-mono font-bold">{lav.placa}</td>
                          <td className="py-1 px-2 truncate max-w-[120px]">{lav.veiculo}</td>
                          <td className="py-1 px-2 text-right font-mono font-semibold">R$ {Number(lav.valor).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Total e Declaração de Quitação */}
            <div className="pt-2 border-t space-y-2">
              <div className="flex justify-between items-center bg-primary/10 p-3 rounded-lg border border-primary/20">
                <span className="font-bold text-sm text-foreground">VALOR TOTAL LIQUIDADO</span>
                <span className="font-bold text-xl text-primary font-mono">
                  R$ {Number(reciboModal.valor_total).toFixed(2)}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground text-center italic">
                Declaramos para os devidos fins que os serviços acima descritos foram devidamente quitados e lançados no caixa.
              </p>
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0 mt-2">
          <Button variant="outline" size="sm" onClick={() => setReciboModal(null)}>
            Fechar
          </Button>
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5 text-xs text-primary border-primary/40 font-semibold"
              onClick={() => {
                if (reciboModal) {
                  setThermalData({
                    tipo: 'quitacao_convenio',
                    titulo: 'RECIBO DE QUITAÇÃO DE CONVÊNIO',
                    codigoIdentificador: `FAT-${String(reciboModal.id).slice(0, 8).toUpperCase()}`,
                    clienteNome: reciboModal.empresa?.nome,
                    clienteDocumento: reciboModal.empresa?.cnpj,
                    dadosConvenio: {
                      empresaNome: reciboModal.empresa?.nome || 'Empresa Conveniada',
                      cnpj: reciboModal.empresa?.cnpj,
                      mesReferencia: reciboModal.mes_referencia,
                      totalLavagens: reciboModal.quantidade_lavagens,
                    },
                    total: Number(reciboModal.valor_total),
                    formaPagamento: reciboModal.forma_pagamento ? formaLabels[reciboModal.forma_pagamento] || reciboModal.forma_pagamento : 'Quitado',
                  });
                  setShowThermalModal(true);
                }
              }}
            >
              <Printer className="h-3.5 w-3.5" />
              Bobina Térmica (80mm/58mm)
            </Button>
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" />
              Imprimir A4
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* Modal de confirmação de estorno com senha de administrador */}
    {cancelVendaTarget && (
      <AdminPasswordDialog
        open={!!cancelVendaTarget}
        onOpenChange={(open) => !open && setCancelVendaTarget(null)}
        tipo="venda_estorno"
        titulo="Autorização para Estorno de Venda"
        descricaoItem={`Venda #${cancelVendaTarget.id.slice(0, 8)} (${formaLabels[cancelVendaTarget.forma_pagamento] || cancelVendaTarget.forma_pagamento})`}
        valorItem={cancelVendaTarget.total}
        referenciaId={cancelVendaTarget.id}
        onSuccess={executarEstornoVenda}
      />
    )}

    {/* Modal de Impressão Térmica 80mm / 58mm */}
    <ThermalReceiptModal
      open={showThermalModal}
      onOpenChange={setShowThermalModal}
      data={thermalData}
      empresaConfig={empresaConfig}
    />
    </>
  );
};

export default CaixaPage;
