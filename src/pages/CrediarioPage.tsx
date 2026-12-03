import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/db/supabase';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import type { Crediario, CrediarioParcela, Cliente, ParcelaStatus } from '@/types/types';
import {
  Plus, Search, ChevronDown, ChevronUp, DollarSign,
  AlertTriangle, CheckCircle2, Clock, User, CalendarDays,
  CreditCard, X, Banknote, RefreshCw, ArrowLeft,
} from 'lucide-react';
import { usePushNotifications } from '@/hooks/usePushNotifications';

// ── helpers ──────────────────────────────────────────────────────────────────
const fmt = (v: number) => `R$ ${v.toFixed(2)}`;
const fmtDate = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('pt-BR');
const today = () => new Date().toISOString().split('T')[0];

const parcelaStatusCfg: Record<string, { label: string; className: string; icon: React.ElementType }> = {
  pendente: { label: 'Pendente',  className: 'bg-warning/15 text-warning border-warning/30',        icon: Clock },
  pago:     { label: 'Pago',      className: 'bg-success/15 text-success border-success/30',        icon: CheckCircle2 },
  vencido:  { label: 'Vencido',   className: 'bg-destructive/15 text-destructive border-destructive/30', icon: AlertTriangle },
};

const crediarioStatusCfg: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  aberto:    { label: 'Em aberto',  variant: 'default' },
  quitado:   { label: 'Quitado',    variant: 'secondary' },
  cancelado: { label: 'Cancelado',  variant: 'destructive' },
};

// ── tipos formulário ──────────────────────────────────────────────────────────
interface FormData {
  cliente_id: string;
  cliente_nome: string;
  cliente_cpf: string;
  descricao: string;
  valor_total: string;
  num_parcelas: string;
  data_venda: string;
  observacao: string;
}

const emptyForm = (): FormData => ({
  cliente_id: '',
  cliente_nome: '',
  cliente_cpf: '',
  descricao: '',
  valor_total: '',
  num_parcelas: '1',
  data_venda: today(),
  observacao: '',
});

// ── componente principal ──────────────────────────────────────────────────────
export default function CrediarioPage() {
  const navigate = useNavigate();
  const [registros, setRegistros] = useState<Crediario[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('todos');
  const [expandido, setExpandido] = useState<string | null>(null);
  const [dialogAberto, setDialogAberto] = useState(false);
  const [form, setForm] = useState<FormData>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [pagandoParcela, setPagandoParcela] = useState<string | null>(null);
  const { notify, requestPermission } = usePushNotifications();

  useEffect(() => {
    const handleBack = (event: KeyboardEvent) => {
      if (event.altKey && event.key === 'ArrowLeft') {
        event.preventDefault();
        navigate('/dashboard');
      }
    };
    window.addEventListener('keydown', handleBack);
    return () => window.removeEventListener('keydown', handleBack);
  }, [navigate]);

  // ── carregamento ────────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('crediario')
      .select(`
        *,
        cliente:clientes!crediario_cliente_id_fkey(nome, telefone),
        parcelas:crediario_parcelas(*)
      `)
      .order('created_at', { ascending: false });

    if (error) { toast.error('Erro ao carregar crediário'); }
    else {
      // Atualiza parcelas vencidas automaticamente
      const hoje = today();
      const atualizados = (data || []).map((c: Crediario) => ({
        ...c,
        parcelas: (c.parcelas || []).map((p: CrediarioParcela) => ({
          ...p,
          status: (p.status === 'pago' ? 'pago' : (p.vencimento < hoje ? 'vencido' : 'pendente')) as ParcelaStatus,
        })),
      }));
      setRegistros(atualizados as Crediario[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    supabase.from('clientes').select('*').order('nome')
      .then(({ data }) => setClientes((data || []) as unknown as Cliente[]));
  }, [load]);

  // ── filtros ─────────────────────────────────────────────────────────────────
  const filtrados = registros.filter(r => {
    const matchBusca = r.cliente_nome.toLowerCase().includes(busca.toLowerCase()) ||
      r.descricao.toLowerCase().includes(busca.toLowerCase());
    const matchStatus = filtroStatus === 'todos' || r.status === filtroStatus;
    return matchBusca && matchStatus;
  });

  // ── totais ──────────────────────────────────────────────────────────────────
  const totalAberto = filtrados
    .filter(r => r.status === 'aberto')
    .reduce((s, r) => s + r.valor_total, 0);
  const totalVencido = filtrados
    .flatMap(r => r.parcelas || [])
    .filter(p => p.status === 'vencido')
    .reduce((s, p) => s + p.valor, 0);
  const totalRecebido = filtrados
    .flatMap(r => r.parcelas || [])
    .filter(p => p.status === 'pago')
    .reduce((s, p) => s + p.valor, 0);

  // ── salvar novo crediário ───────────────────────────────────────────────────
  const handleSalvar = async () => {
    if (!form.cliente_nome.trim()) { toast.error('Informe o nome do cliente'); return; }
    if (!form.descricao.trim()) { toast.error('Informe a descrição'); return; }
    const valor = parseFloat(form.valor_total);
    if (isNaN(valor) || valor <= 0) { toast.error('Valor inválido'); return; }
    const numParcelas = parseInt(form.num_parcelas);
    if (isNaN(numParcelas) || numParcelas < 1) { toast.error('Número de parcelas inválido'); return; }

    setSaving(true);
    const { data: credData, error: credErr } = await supabase
      .from('crediario')
      .insert({
        cliente_id:   form.cliente_id || null,
        cliente_nome: form.cliente_nome.trim(),
        cliente_cpf:  form.cliente_cpf.trim() || null,
        descricao:    form.descricao.trim(),
        valor_total:  valor,
        num_parcelas: numParcelas,
        data_venda:   form.data_venda,
        observacao:   form.observacao.trim() || null,
      })
      .select()
      .maybeSingle();

    if (credErr || !credData) {
      toast.error('Erro ao salvar crediário');
      setSaving(false);
      return;
    }

    // Gerar parcelas
    const valorParcela = parseFloat((valor / numParcelas).toFixed(2));
    const parcelas = Array.from({ length: numParcelas }, (_, i) => {
      const venc = new Date(form.data_venda + 'T00:00:00');
      venc.setMonth(venc.getMonth() + i + 1);
      return {
        crediario_id: credData.id,
        numero: i + 1,
        valor: i === numParcelas - 1
          ? parseFloat((valor - valorParcela * (numParcelas - 1)).toFixed(2))
          : valorParcela,
        vencimento: venc.toISOString().split('T')[0],
        status: 'pendente',
      };
    });

    const { error: pErr } = await supabase.from('crediario_parcelas').insert(parcelas);
    if (pErr) { toast.error('Erro ao gerar parcelas'); setSaving(false); return; }

    toast.success(`Crediário criado: ${numParcelas}x ${fmt(valorParcela)}`);
    setDialogAberto(false);
    setForm(emptyForm());
    load();
    setSaving(false);
  };

  // ── pagar parcela ───────────────────────────────────────────────────────────
  const handlePagarParcela = async (parcela: CrediarioParcela, crediario: Crediario) => {
    if (parcela.status === 'pago') return;
    setPagandoParcela(parcela.id);

    const { error } = await supabase
      .from('crediario_parcelas')
      .update({ status: 'pago', pago_em: today(), forma_pagamento: 'dinheiro' })
      .eq('id', parcela.id);

    if (error) { toast.error('Erro ao registrar pagamento'); setPagandoParcela(null); return; }

    // Verificar se todas as parcelas foram pagas → quitar crediário
    const todasPagas = (crediario.parcelas || [])
      .filter(p => p.id !== parcela.id)
      .every(p => p.status === 'pago');

    if (todasPagas) {
      await supabase.from('crediario').update({ status: 'quitado' }).eq('id', crediario.id);
      toast.success('Crediário quitado!');
      await requestPermission();
      notify('✅ Crediário quitado!', {
        body: `${crediario.cliente_nome} — ${fmt(crediario.valor_total)} quitado.`,
        tag: `crediario-${crediario.id}`,
        data: { url: '/crediario' },
      });
    } else {
      toast.success(`Parcela ${parcela.numero} paga`);
    }

    load();
    setPagandoParcela(null);
  };

  // ── cliente selecionado ─────────────────────────────────────────────────────
  const handleClienteSelect = (id: string) => {
    const c = clientes.find(c => c.id === id);
    setForm(f => ({ ...f, cliente_id: id, cliente_nome: c?.nome ?? '' }));
  };

  // ── render ──────────────────────────────────────────────────────────────────
  return (
    <MainLayout>
    <div className="space-y-4 animate-fade-in">
      {/* Cabeçalho */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start gap-2 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 -ml-2"
            onClick={() => navigate('/dashboard')}
            aria-label="Voltar para a página principal"
            title="Voltar para a página principal (Alt + ←)"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-balance">Crediário / Fiado</h1>
            <p className="text-xs text-muted-foreground">Vendas a prazo e controle de parcelas</p>
          </div>
        </div>
        <Button onClick={() => { setForm(emptyForm()); setDialogAberto(true); }} className="shrink-0 gap-1.5">
          <Plus className="w-4 h-4" />
          Nova venda a prazo
        </Button>
      </div>

      {/* Cards resumo */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Card className="shadow-card card-lift">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10 shrink-0"><CreditCard className="w-5 h-5 text-primary" /></div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Em aberto</p>
              <p className="text-lg font-bold text-primary truncate">{fmt(totalAberto)}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="shadow-card card-lift">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-destructive/10 shrink-0"><AlertTriangle className="w-5 h-5 text-destructive" /></div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Vencido</p>
              <p className="text-lg font-bold text-destructive truncate">{fmt(totalVencido)}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="shadow-card card-lift col-span-2 md:col-span-1">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-success/10 shrink-0"><CheckCircle2 className="w-5 h-5 text-success" /></div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Recebido</p>
              <p className="text-lg font-bold text-success truncate">{fmt(totalRecebido)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filtros */}
      <div className="flex flex-col md:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Buscar cliente ou descrição..."
            value={busca}
            onChange={e => setBusca(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={filtroStatus} onValueChange={setFiltroStatus}>
          <SelectTrigger className="md:w-40">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            <SelectItem value="aberto">Em aberto</SelectItem>
            <SelectItem value="quitado">Quitado</SelectItem>
            <SelectItem value="cancelado">Cancelado</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="icon" onClick={load} className="shrink-0">
          <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
        </Button>
      </div>

      {/* Lista de crediários */}
      {loading ? (
        <div className="text-center py-12 text-muted-foreground text-sm">Carregando...</div>
      ) : filtrados.length === 0 ? (
        <Card className="shadow-card">
          <CardContent className="py-12 text-center text-muted-foreground">
            <CreditCard className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm">Nenhum registro encontrado</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtrados.map(registro => {
            const isExpanded = expandido === registro.id;
            const cfg = crediarioStatusCfg[registro.status];
            const parcelasVencidas = (registro.parcelas || []).filter(p => p.status === 'vencido').length;
            const parcelasPagas   = (registro.parcelas || []).filter(p => p.status === 'pago').length;

            return (
              <Card
                key={registro.id}
                className={cn(
                  'shadow-card transition-all',
                  parcelasVencidas > 0 && registro.status === 'aberto' && 'border-destructive/50',
                )}
              >
                {/* Cabeçalho do registro */}
                <CardHeader
                  className="p-4 cursor-pointer select-none"
                  onClick={() => setExpandido(isExpanded ? null : registro.id)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm truncate">{registro.cliente_nome}</span>
                        <Badge variant={cfg.variant} className="text-xs">{cfg.label}</Badge>
                        {parcelasVencidas > 0 && registro.status === 'aberto' && (
                          <Badge variant="destructive" className="text-xs gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            {parcelasVencidas} vencida{parcelasVencidas > 1 ? 's' : ''}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">{registro.descricao}</p>
                      <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                        <span className="flex items-center gap-1">
                          <CalendarDays className="w-3 h-3" />
                          {fmtDate(registro.data_venda)}
                        </span>
                        <span className="flex items-center gap-1">
                          <CreditCard className="w-3 h-3" />
                          {parcelasPagas}/{registro.num_parcelas} parcelas
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-base">{fmt(registro.valor_total)}</p>
                      <p className="text-xs text-muted-foreground">{registro.num_parcelas}x</p>
                      {isExpanded
                        ? <ChevronUp className="w-4 h-4 ml-auto text-muted-foreground mt-1" />
                        : <ChevronDown className="w-4 h-4 ml-auto text-muted-foreground mt-1" />}
                    </div>
                  </div>
                </CardHeader>

                {/* Parcelas expandidas */}
                {isExpanded && (
                  <CardContent className="pt-0 pb-4 px-4">
                    <Separator className="mb-3" />
                    <div className="space-y-2">
                      {(registro.parcelas || [])
                        .sort((a, b) => a.numero - b.numero)
                        .map(parcela => {
                          const pcfg = parcelaStatusCfg[parcela.status];
                          const Icon = pcfg.icon;
                          return (
                            <div
                              key={parcela.id}
                              className={cn(
                                'flex items-center justify-between gap-2 p-3 rounded-lg border',
                                pcfg.className,
                              )}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Icon className="w-4 h-4 shrink-0" />
                                <div className="min-w-0">
                                  <p className="text-xs font-medium">Parcela {parcela.numero}</p>
                                  <p className="text-xs opacity-75">Vence: {fmtDate(parcela.vencimento)}</p>
                                  {parcela.pago_em && (
                                    <p className="text-xs opacity-75">Pago: {fmtDate(parcela.pago_em)}</p>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-bold text-sm">{fmt(parcela.valor)}</span>
                                {parcela.status !== 'pago' && registro.status === 'aberto' && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs gap-1 border-success/50 text-success hover:bg-success/10"
                                    disabled={pagandoParcela === parcela.id}
                                    onClick={() => handlePagarParcela(parcela, registro)}
                                  >
                                    <Banknote className="w-3 h-3" />
                                    {pagandoParcela === parcela.id ? '...' : 'Pagar'}
                                  </Button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Dialog nova venda a prazo */}
      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle>Nova venda a prazo</DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[70vh]">
            <div className="space-y-4 pr-1">
              {/* Cliente */}
              <div className="space-y-1.5">
                <Label>Cliente cadastrado (opcional)</Label>
                <Select value={form.cliente_id} onValueChange={handleClienteSelect}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecionar cliente..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem vínculo</SelectItem>
                    {clientes.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Nome do cliente *</Label>
                <Input
                  placeholder="Nome completo"
                  value={form.cliente_nome}
                  onChange={e => setForm(f => ({ ...f, cliente_nome: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label>CPF (opcional)</Label>
                <Input
                  placeholder="000.000.000-00"
                  value={form.cliente_cpf}
                  onChange={e => setForm(f => ({ ...f, cliente_cpf: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Descrição *</Label>
                <Input
                  placeholder="Ex: Refeição 15/05, Lavagem completa..."
                  value={form.descricao}
                  onChange={e => setForm(f => ({ ...f, descricao: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Valor total *</Label>
                  <Input
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="0,00"
                    value={form.valor_total}
                    onChange={e => setForm(f => ({ ...f, valor_total: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Nº de parcelas *</Label>
                  <Input
                    type="number"
                    min="1"
                    max="36"
                    placeholder="1"
                    value={form.num_parcelas}
                    onChange={e => setForm(f => ({ ...f, num_parcelas: e.target.value }))}
                  />
                </div>
              </div>

              {/* Preview das parcelas */}
              {parseFloat(form.valor_total) > 0 && parseInt(form.num_parcelas) >= 1 && (
                <div className="p-3 rounded-lg bg-muted/50 text-xs space-y-1">
                  <p className="font-medium">Resumo:</p>
                  <p>{parseInt(form.num_parcelas)}x de {fmt(parseFloat(form.valor_total) / parseInt(form.num_parcelas))}</p>
                  <p className="text-muted-foreground">1ª parcela vence em {(() => {
                    const d = new Date(form.data_venda + 'T00:00:00');
                    d.setMonth(d.getMonth() + 1);
                    return d.toLocaleDateString('pt-BR');
                  })()}</p>
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Data da venda</Label>
                <Input
                  type="date"
                  value={form.data_venda}
                  onChange={e => setForm(f => ({ ...f, data_venda: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Observação</Label>
                <Input
                  placeholder="Observações opcionais..."
                  value={form.observacao}
                  onChange={e => setForm(f => ({ ...f, observacao: e.target.value }))}
                />
              </div>
            </div>
          </ScrollArea>

          <div className="flex gap-2 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => setDialogAberto(false)}>
              <X className="w-4 h-4 mr-1.5" /> Cancelar
            </Button>
            <Button className="flex-1" onClick={handleSalvar} disabled={saving}>
              <Plus className="w-4 h-4 mr-1.5" />
              {saving ? 'Salvando...' : 'Criar crediário'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
    </MainLayout>
  );
}
