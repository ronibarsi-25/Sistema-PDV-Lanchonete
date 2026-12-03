import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/db/supabase';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import type { FinanceiroLancamento, FinanceiroCategoria, LancamentoTipo } from '@/types/types';
import {
  Plus, TrendingUp, TrendingDown, DollarSign, RefreshCw,
  Pencil, Trash2, X, Check, AlertCircle, Wallet, FileDown, Loader2, ArrowLeft,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';
import FluxoCaixaRelatorio from '@/components/FluxoCaixaRelatorio';

// ── helpers ──────────────────────────────────────────────────────────────────
const fmt = (v: number) => `R$ ${v.toFixed(2)}`;
const fmtDate = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('pt-BR');
const today = () => new Date().toISOString().split('T')[0];
const firstOfMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
};

interface FormData {
  tipo: LancamentoTipo;
  descricao: string;
  valor: string;
  categoria_id: string;
  data_competencia: string;
  data_pagamento: string;
  pago: boolean;
  observacao: string;
}

const emptyForm = (tipo: LancamentoTipo = 'despesa'): FormData => ({
  tipo,
  descricao: '',
  valor: '',
  categoria_id: '',
  data_competencia: today(),
  data_pagamento: '',
  pago: false,
  observacao: '',
});

// ── página ───────────────────────────────────────────────────────────────────
export default function FluxoCaixaPage() {
  const navigate = useNavigate();
  const [lancamentos, setLancamentos] = useState<FinanceiroLancamento[]>([]);
  const [categorias, setCategorias] = useState<FinanceiroCategoria[]>([]);
  const [vendas, setVendas] = useState<{ tipo: string; total: number; created_at: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [inicio, setInicio] = useState(firstOfMonth());
  const [fim, setFim] = useState(today());
  const [dialogAberto, setDialogAberto] = useState(false);
  const [editando, setEditando] = useState<FinanceiroLancamento | null>(null);
  const [form, setForm] = useState<FormData>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [deletando, setDeletando] = useState<string | null>(null);
  const [abaAtiva, setAbaAtiva] = useState<LancamentoTipo | 'todos'>('todos');
  const [gerandoPDF, setGerandoPDF] = useState(false);
  const relatorioRef = useRef<HTMLDivElement>(null);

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
    const [lanc, cats, vend] = await Promise.all([
      supabase
        .from('financeiro_lancamentos')
        .select('*, categoria:financeiro_categorias(*)')
        .gte('data_competencia', inicio)
        .lte('data_competencia', fim)
        .order('data_competencia', { ascending: false }),
      supabase.from('financeiro_categorias').select('*').order('tipo').order('nome'),
      supabase
        .from('vendas')
        .select('tipo,total,created_at')
        .gte('created_at', inicio + 'T00:00:00')
        .lte('created_at', fim + 'T23:59:59'),
    ]);

    if (lanc.error) toast.error('Erro ao carregar lançamentos');
    else setLancamentos(lanc.data || []);

    if (!cats.error) setCategorias(cats.data || []);
    if (!vend.error) setVendas(vend.data || []);
    setLoading(false);
  }, [inicio, fim]);

  useEffect(() => { load(); }, [load]);

  // ── totais ──────────────────────────────────────────────────────────────────
  const totalVendas = vendas.reduce((s, v) => s + v.total, 0);
  const totalReceitas = lancamentos.filter(l => l.tipo === 'receita').reduce((s, l) => s + l.valor, 0);
  const totalDespesas = lancamentos.filter(l => l.tipo === 'despesa').reduce((s, l) => s + l.valor, 0);
  const entradas = totalVendas + totalReceitas;
  const saldo = entradas - totalDespesas;

  // ── gráfico agrupado por dia ─────────────────────────────────────────────
  const dadosDiarios = (() => {
    const map: Record<string, { dia: string; receitas: number; despesas: number }> = {};
    vendas.forEach(v => {
      const d = v.created_at.split('T')[0];
      if (!map[d]) map[d] = { dia: d.slice(5), receitas: 0, despesas: 0 };
      map[d].receitas += v.total;
    });
    lancamentos.forEach(l => {
      const d = l.data_competencia;
      if (!map[d]) map[d] = { dia: d.slice(5), receitas: 0, despesas: 0 };
      if (l.tipo === 'receita') map[d].receitas += l.valor;
      else map[d].despesas += l.valor;
    });
    return Object.values(map).sort((a, b) => a.dia.localeCompare(b.dia));
  })();

  // ── filtro por aba ───────────────────────────────────────────────────────
  const filtrados = lancamentos.filter(l =>
    abaAtiva === 'todos' ? true : (l.tipo as string) === (abaAtiva as string)
  );

  // ── gerar PDF ────────────────────────────────────────────────────────────
  const handleExportarPDF = async () => {
    if (!relatorioRef.current) return;
    setGerandoPDF(true);
    try {
      const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);

      const canvas = await html2canvas(relatorioRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = (canvas.height * pdfW) / canvas.width;

      // Se o conteúdo for mais alto que A4, adiciona páginas
      const pageH = pdf.internal.pageSize.getHeight();
      if (pdfH <= pageH) {
        pdf.addImage(imgData, 'PNG', 0, 0, pdfW, pdfH);
      } else {
        let posY = 0;
        while (posY < pdfH) {
          pdf.addImage(imgData, 'PNG', 0, -posY, pdfW, pdfH);
          posY += pageH;
          if (posY < pdfH) pdf.addPage();
        }
      }

      const mesAno = `${inicio.slice(0, 7)}`;
      pdf.save(`fluxo-caixa-${mesAno}.pdf`);
      toast.success('PDF gerado com sucesso!');
    } catch {
      toast.error('Erro ao gerar PDF');
    } finally {
      setGerandoPDF(false);
    }
  };

  // ── salvar lançamento ────────────────────────────────────────────────────
  const handleSalvar = async () => {
    if (!form.descricao.trim()) { toast.error('Informe a descrição'); return; }
    const valor = parseFloat(form.valor);
    if (isNaN(valor) || valor <= 0) { toast.error('Valor inválido'); return; }

    setSaving(true);
    const payload = {
      tipo: form.tipo,
      descricao: form.descricao.trim(),
      valor,
      categoria_id: form.categoria_id && form.categoria_id !== 'none' ? form.categoria_id : null,
      data_competencia: form.data_competencia,
      data_pagamento: form.data_pagamento || null,
      pago: form.pago,
      observacao: form.observacao.trim() || null,
    };

    const { error } = editando
      ? await supabase.from('financeiro_lancamentos').update(payload).eq('id', editando.id)
      : await supabase.from('financeiro_lancamentos').insert(payload);

    if (error) { toast.error('Erro ao salvar lançamento'); }
    else {
      toast.success(editando ? 'Lançamento atualizado' : 'Lançamento registrado');
      setDialogAberto(false);
      setEditando(null);
      setForm(emptyForm());
      load();
    }
    setSaving(false);
  };

  const handleEditar = (l: FinanceiroLancamento) => {
    setEditando(l);
    setForm({
      tipo: l.tipo,
      descricao: l.descricao,
      valor: l.valor.toString(),
      categoria_id: l.categoria_id ?? '',
      data_competencia: l.data_competencia,
      data_pagamento: l.data_pagamento ?? '',
      pago: l.pago,
      observacao: l.observacao ?? '',
    });
    setDialogAberto(true);
  };

  const handleDeletar = async (id: string) => {
    setDeletando(id);
    const { error } = await supabase.from('financeiro_lancamentos').delete().eq('id', id);
    if (error) toast.error('Erro ao excluir');
    else { toast.success('Lançamento excluído'); load(); }
    setDeletando(null);
  };

  const abrirNovo = (tipo: LancamentoTipo) => {
    setEditando(null);
    setForm(emptyForm(tipo));
    setDialogAberto(true);
  };

  const catsFiltradas = categorias.filter(c => c.tipo === form.tipo);

  // ── render ──────────────────────────────────────────────────────────────────
  return (
    <MainLayout>
    <div className="space-y-4 animate-fade-in">
      {/* Componente oculto para geração de PDF */}
      <FluxoCaixaRelatorio
        ref={relatorioRef}
        lancamentos={lancamentos}
        vendas={vendas}
        categorias={categorias}
        inicio={inicio}
        fim={fim}
      />

      {/* Cabeçalho */}
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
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
              <h1 className="text-xl font-bold text-balance">Fluxo de Caixa</h1>
              <p className="text-xs text-muted-foreground">Controle de despesas e receitas</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportarPDF}
            disabled={gerandoPDF || loading}
            className="h-9 gap-1.5 shrink-0"
          >
            {gerandoPDF
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : <FileDown className="w-4 h-4" />
            }
            <span className="sr-only md:not-sr-only">{gerandoPDF ? 'Gerando...' : 'Exportar PDF'}</span>
          </Button>
        </div>

        {/* Botões de lançamento */}
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1 md:flex-none gap-1.5 border-success/50 text-success hover:bg-success/10"
            onClick={() => abrirNovo('receita')}
          >
            <TrendingUp className="w-4 h-4" />
            <span>+ Receita</span>
          </Button>
          <Button
            variant="outline"
            className="flex-1 md:flex-none gap-1.5 border-destructive/50 text-destructive hover:bg-destructive/10"
            onClick={() => abrirNovo('despesa')}
          >
            <TrendingDown className="w-4 h-4" />
            <span>- Despesa</span>
          </Button>
        </div>
      </div>

      {/* Filtro de período */}
      <Card className="shadow-card">
        <CardContent className="p-3">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-muted-foreground">Período</span>
            <div className="flex flex-col md:flex-row md:items-center gap-2">
              <div className="flex items-center gap-2 flex-1">
                <Input
                  type="date"
                  value={inicio}
                  onChange={e => setInicio(e.target.value)}
                  className="flex-1 h-9 text-xs"
                />
                <span className="text-xs text-muted-foreground shrink-0">até</span>
                <Input
                  type="date"
                  value={fim}
                  onChange={e => setFim(e.target.value)}
                  className="flex-1 h-9 text-xs"
                />
              </div>
              <Button size="sm" variant="outline" onClick={load} className="h-9 gap-1 md:w-auto w-full">
                <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
                Atualizar
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Cards resumo — 1 coluna mobile, 2 colunas desktop */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="shadow-card card-lift">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <DollarSign className="w-4 h-4 text-success shrink-0" />
              <p className="text-xs text-muted-foreground">Entradas</p>
            </div>
            <p className="text-lg font-bold text-success truncate">{fmt(entradas)}</p>
            <p className="text-xs text-muted-foreground">Vendas + receitas</p>
          </CardContent>
        </Card>
        <Card className="shadow-card card-lift">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <TrendingDown className="w-4 h-4 text-destructive shrink-0" />
              <p className="text-xs text-muted-foreground">Saídas</p>
            </div>
            <p className="text-lg font-bold text-destructive truncate">{fmt(totalDespesas)}</p>
            <p className="text-xs text-muted-foreground">Total despesas</p>
          </CardContent>
        </Card>
        <Card className={cn('shadow-card card-lift', saldo < 0 && 'border-destructive/40')}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Wallet className={cn('w-4 h-4 shrink-0', saldo >= 0 ? 'text-primary' : 'text-destructive')} />
              <p className="text-xs text-muted-foreground">Saldo</p>
            </div>
            <p className={cn('text-lg font-bold truncate', saldo >= 0 ? 'text-primary' : 'text-destructive')}>
              {fmt(saldo)}
            </p>
            {saldo < 0 && (
              <p className="text-xs text-destructive flex items-center gap-1 mt-0.5">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>Saldo negativo</span>
              </p>
            )}
          </CardContent>
        </Card>
        <Card className="shadow-card card-lift">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Plus className="w-4 h-4 text-lavajato shrink-0" />
              <p className="text-xs text-muted-foreground">Vendas PDV</p>
            </div>
            <p className="text-lg font-bold text-lavajato truncate">{fmt(totalVendas)}</p>
            <p className="text-xs text-muted-foreground">{vendas.length} venda{vendas.length !== 1 ? 's' : ''}</p>
          </CardContent>
        </Card>
      </div>

      {/* Gráfico diário */}
      {dadosDiarios.length > 0 && (
        <Card className="shadow-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-balance flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-primary" />
              Entradas × Saídas por dia
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="w-full min-w-0 overflow-hidden h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dadosDiarios} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                  <XAxis dataKey="dia" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={v => `R$${v}`} />
                  <Tooltip formatter={(v: number) => fmt(v)} contentStyle={{ fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} layout="horizontal" />
                  <Bar dataKey="receitas" name="Entradas" radius={[3,3,0,0]} fill="hsl(var(--success))" />
                  <Bar dataKey="despesas" name="Despesas" radius={[3,3,0,0]} fill="hsl(var(--destructive))" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Lista de lançamentos */}
      <Card className="shadow-card">
        <CardHeader className="pb-0">
          <Tabs value={abaAtiva} onValueChange={v => setAbaAtiva(v as LancamentoTipo | 'todos')}>
            <TabsList className="w-full">
              <TabsTrigger value="todos"   className="flex-1">Todos</TabsTrigger>
              <TabsTrigger value="receita" className="flex-1">Receitas</TabsTrigger>
              <TabsTrigger value="despesa" className="flex-1">Despesas</TabsTrigger>
            </TabsList>

            <TabsContent value={abaAtiva} className="mt-0">
              {loading ? (
                <div className="py-8 text-center text-muted-foreground text-sm">Carregando...</div>
              ) : filtrados.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground text-sm">
                  Nenhum lançamento no período
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {filtrados.map(l => (
                    <div key={l.id} className="flex items-center gap-2 py-3 px-1 min-w-0">
                      <div className={cn(
                        'p-1.5 rounded-lg shrink-0',
                        l.tipo === 'receita' ? 'bg-success/10' : 'bg-destructive/10',
                      )}>
                        {l.tipo === 'receita'
                          ? <TrendingUp className="w-4 h-4 text-success" />
                          : <TrendingDown className="w-4 h-4 text-destructive" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{l.descricao}</p>
                        <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                          <span className="text-xs text-muted-foreground">{fmtDate(l.data_competencia)}</span>
                          {l.categoria && (
                            <Badge variant="outline" className="text-xs h-4 px-1">{l.categoria.nome}</Badge>
                          )}
                          {!l.pago && l.tipo === 'despesa' && (
                            <Badge variant="secondary" className="text-xs h-4 px-1">A pagar</Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className={cn(
                          'font-bold text-sm',
                          l.tipo === 'receita' ? 'text-success' : 'text-destructive',
                        )}>
                          {l.tipo === 'receita' ? '+' : '-'}{fmt(l.valor)}
                        </span>
                        <Button
                          variant="ghost" size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-foreground"
                          onClick={() => handleEditar(l)}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost" size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          disabled={deletando === l.id}
                          onClick={() => handleDeletar(l.id)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardHeader>
      </Card>

      {/* Dialog novo/editar lançamento */}
      <Dialog open={dialogAberto} onOpenChange={open => { setDialogAberto(open); if (!open) setEditando(null); }}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
          <DialogHeader>
            <DialogTitle>{editando ? 'Editar lançamento' : `Nova ${form.tipo === 'receita' ? 'receita' : 'despesa'}`}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Tipo */}
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <div className="flex gap-2">
                {(['receita', 'despesa'] as LancamentoTipo[]).map(t => (
                  <button
                    key={t}
                    onClick={() => setForm(f => ({ ...f, tipo: t }))}
                    className={cn(
                      'flex-1 py-2 rounded-lg text-sm font-medium border transition-colors',
                      form.tipo === t
                        ? t === 'receita'
                          ? 'bg-success/15 border-success/50 text-success'
                          : 'bg-destructive/15 border-destructive/50 text-destructive'
                        : 'border-border text-muted-foreground hover:bg-muted',
                    )}
                  >
                    {t === 'receita' ? '+ Receita' : '- Despesa'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Descrição *</Label>
              <Input
                placeholder="Ex: Compra de ingredientes, aluguel..."
                value={form.descricao}
                onChange={e => setForm(f => ({ ...f, descricao: e.target.value }))}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Valor *</Label>
                <Input
                  type="number" min="0.01" step="0.01" placeholder="0,00"
                  value={form.valor}
                  onChange={e => setForm(f => ({ ...f, valor: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Categoria</Label>
                <Select value={form.categoria_id} onValueChange={v => setForm(f => ({ ...f, categoria_id: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecionar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem categoria</SelectItem>
                    {catsFiltradas.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Data competência</Label>
                <Input type="date" value={form.data_competencia}
                  onChange={e => setForm(f => ({ ...f, data_competencia: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Data pagamento</Label>
                <Input type="date" value={form.data_pagamento}
                  onChange={e => setForm(f => ({ ...f, data_pagamento: e.target.value }))} />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                id="pago"
                checked={form.pago}
                onCheckedChange={v => setForm(f => ({ ...f, pago: v }))}
              />
              <Label htmlFor="pago" className="cursor-pointer">
                {form.tipo === 'receita' ? 'Já recebido' : 'Já pago'}
              </Label>
            </div>

            <div className="space-y-1.5">
              <Label>Observação</Label>
              <Input
                placeholder="Observações opcionais..."
                value={form.observacao}
                onChange={e => setForm(f => ({ ...f, observacao: e.target.value }))}
              />
            </div>

            <div className="flex gap-2 pt-1">
              <Button variant="outline" className="flex-1" onClick={() => { setDialogAberto(false); setEditando(null); }}>
                <X className="w-4 h-4 mr-1.5" /> Cancelar
              </Button>
              <Button className="flex-1" onClick={handleSalvar} disabled={saving}>
                <Check className="w-4 h-4 mr-1.5" />
                {saving ? 'Salvando...' : editando ? 'Atualizar' : 'Registrar'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
    </MainLayout>
  );
}

