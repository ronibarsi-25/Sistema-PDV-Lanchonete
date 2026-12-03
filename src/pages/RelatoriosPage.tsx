import React, { useState, useEffect, useMemo, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { supabase } from '@/db/supabase';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import {
  TrendingUp, TrendingDown, DollarSign, ShoppingBag, Receipt,
  ShieldAlert, AlertTriangle, ArrowUpRight, ArrowDownRight,
  Calendar, Download, Filter, Plus, Search,
  RefreshCw, CheckCircle, Clock, Truck, FileText,
  CreditCard, Store, Car, FileSpreadsheet, PieChart as PieChartIcon,
  Calculator, UserCheck, AlertCircle, Building2,
} from 'lucide-react';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import type { Venda, CompraMercadoria, CancelamentoLog, FinanceiroLancamento } from '@/types/types';

// ── Tipos complementares para os relatórios ────────────────────────────────────
interface TurnoCaixaRelatorio {
  id: string;
  operador_nome: string;
  data_abertura: string;
  data_fechamento: string | null;
  saldo_inicial: number;
  saldo_apurado: number;
  saldo_informado: number;
  diferenca: number;
  total_vendas_dinheiro: number;
  total_vendas_pix: number;
  total_vendas_cartao: number;
  total_suprimentos: number;
  total_sangrias: number;
  status: string;
  observacoes: string | null;
  created_at: string;
}

interface CrediarioParcelaRelatorio {
  id: string;
  crediario_id: string;
  numero: number;
  valor: number;
  vencimento: string;
  pago_em: string | null;
  status: 'pendente' | 'pago' | 'vencido';
  forma_pagamento: string | null;
  cliente_nome?: string;
  created_at: string;
}

interface FilaVeiculoRelatorio {
  id: string;
  placa: string;
  modelo: string | null;
  cor: string | null;
  cliente_nome: string | null;
  cliente_telefone: string | null;
  status: string;
  total: number;
  forma_pagamento: string | null;
  created_at: string;
}

interface LavagemFrotaRelatorio {
  id: string;
  placa: string;
  modelo: string | null;
  valor: number;
  data_lavagem: string;
  empresa_nome?: string;
}

interface FaturaConvenioRelatorio {
  id: string;
  empresa_nome?: string;
  mes_referencia: string;
  data_vencimento: string;
  quantidade_lavagens: number;
  valor_total: number;
  status: string;
}

const COLORS = [
  'hsl(var(--primary))',
  'hsl(var(--lavajato))',
  '#f59e0b',
  '#10b981',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
];

const formaPagamentoLabels: Record<string, string> = {
  dinheiro: 'Dinheiro',
  pix: 'PIX',
  cartao_credito: 'Cartão Crédito',
  cartao_debito: 'Cartão Débito',
  fiado: 'Fiado / Crediário',
  convenio: 'Convênio Frotas',
  outro: 'Outro',
};

const tipoVendaLabels: Record<string, string> = {
  comanda: 'Comanda / Mesas',
  lavajato: 'Lava-Jato',
  delivery: 'Delivery',
  balcao: 'Balcão / Rápida',
  avulsa: 'Balcão / Rápida',
};

const tipoCancelamentoBadge: Record<string, { label: string; className: string }> = {
  produto_comanda: { label: 'Produto de Comanda', className: 'bg-amber-500/15 text-amber-500 border-amber-500/30' },
  mesa: { label: 'Mesa Completa', className: 'bg-destructive/15 text-destructive border-destructive/30' },
  servico_lavajato: { label: 'Serviço Lava-Jato', className: 'bg-lavajato/15 text-lavajato border-lavajato/30' },
  item_pdv: { label: 'Item do PDV', className: 'bg-warning/15 text-warning border-warning/30' },
  venda_estorno: { label: 'Estorno de Venda', className: 'bg-destructive/20 text-destructive border-destructive/40' },
};

export const RelatoriosPage: React.FC = () => {
  const { user, profile } = useAuth();
  const [activeTab, setActiveTab] = useState('vendas');
  const [periodo, setPeriodo] = useState('mes'); // 'hoje' | '7dias' | 'mes' | 'todos'
  const [loading, setLoading] = useState(false);

  // Dados carregados do banco
  const [vendas, setVendas] = useState<Venda[]>([]);
  const [compras, setCompras] = useState<CompraMercadoria[]>([]);
  const [cancelamentos, setCancelamentos] = useState<CancelamentoLog[]>([]);
  const [lancamentos, setLancamentos] = useState<FinanceiroLancamento[]>([]);
  const [turnos, setTurnos] = useState<TurnoCaixaRelatorio[]>([]);
  const [parcelas, setParcelas] = useState<CrediarioParcelaRelatorio[]>([]);
  const [veiculosLJ, setVeiculosLJ] = useState<FilaVeiculoRelatorio[]>([]);
  const [lavagensFrota, setLavagensFrota] = useState<LavagemFrotaRelatorio[]>([]);
  const [faturasConvenio, setFaturasConvenio] = useState<FaturaConvenioRelatorio[]>([]);

  // Filtros de busca
  const [buscaVendas, setBuscaVendas] = useState('');
  const [filtroTipoVenda, setFiltroTipoVenda] = useState('all');
  const [filtroFormaVenda, setFiltroFormaVenda] = useState('all');

  const [buscaCompras, setBuscaCompras] = useState('');
  const [buscaCancelamentos, setBuscaCancelamentos] = useState('');
  const [buscaCaixa, setBuscaCaixa] = useState('');
  const [buscaCrediario, setBuscaCrediario] = useState('');
  const [buscaLavaJato, setBuscaLavaJato] = useState('');

  // Modal Nova Compra
  const [modalCompraAberto, setModalCompraAberto] = useState(false);
  const [novaCompra, setNovaCompra] = useState({
    fornecedor_nome: '',
    numero_nota: '',
    categoria: 'insumos',
    valor_total: '',
    forma_pagamento: 'pix',
    data_compra: new Date().toISOString().split('T')[0],
    observacoes: '',
  });

  // Carregar dados de todos os módulos
  const carregarDados = useCallback(async () => {
    setLoading(true);
    try {
      const agora = new Date();
      let dataInicio = new Date(0).toISOString();

      if (periodo === 'hoje') {
        const d = new Date(agora);
        d.setHours(0, 0, 0, 0);
        dataInicio = d.toISOString();
      } else if (periodo === '7dias') {
        const d = new Date(agora);
        d.setDate(d.getDate() - 7);
        d.setHours(0, 0, 0, 0);
        dataInicio = d.toISOString();
      } else if (periodo === 'mes') {
        const d = new Date(agora.getFullYear(), agora.getMonth(), 1);
        dataInicio = d.toISOString();
      }

      const dataInicioDate = dataInicio.split('T')[0];

      // Requisições em paralelo
      const [
        resVendas,
        resCompras,
        resCancel,
        resLanc,
        resTurnos,
        resParcelas,
        resVeiculos,
        resFrotas,
        resFaturas,
        resClientes,
        resEmpresas,
        resCrediarios,
      ] = await Promise.all([
        supabase
          .from('vendas')
          .select('*')
          .gte('created_at', dataInicio)
          .order('created_at', { ascending: false }),
        supabase
          .from('compras_mercadorias')
          .select('*')
          .gte('data_compra', dataInicioDate)
          .order('data_compra', { ascending: false }),
        supabase
          .from('cancelamentos_log')
          .select('*')
          .gte('created_at', dataInicio)
          .order('created_at', { ascending: false }),
        supabase
          .from('financeiro_lancamentos')
          .select('*')
          .gte('data_competencia', dataInicioDate)
          .order('data_competencia', { ascending: false }),
        supabase
          .from('turnos_caixa')
          .select('*')
          .gte('created_at', dataInicio)
          .order('created_at', { ascending: false }),
        supabase
          .from('crediario_parcelas')
          .select('*')
          .gte('created_at', dataInicio)
          .order('vencimento', { ascending: true }),
        supabase
          .from('fila_veiculos')
          .select('id,placa,modelo,cor,cliente_nome,cliente_telefone,status,total,forma_pagamento,created_at')
          .gte('created_at', dataInicio)
          .order('created_at', { ascending: false }),
        supabase
          .from('lavagens_frota')
          .select('id,placa,modelo,valor,data_lavagem,empresa_id')
          .gte('data_lavagem', dataInicioDate)
          .order('data_lavagem', { ascending: false }),
        supabase
          .from('faturas_convenio')
          .select('id,empresa_id,mes_referencia,data_vencimento,quantidade_lavagens,valor_total,status')
          .order('created_at', { ascending: false }),
        supabase.from('clientes').select('id,nome'),
        supabase.from('empresas_conveniadas').select('id,nome'),
        supabase.from('crediario').select('id,cliente_id'),
      ]);

      if (resVendas.data) setVendas(resVendas.data as Venda[]);
      if (resCompras.data) setCompras(resCompras.data as CompraMercadoria[]);
      if (resCancel.data) setCancelamentos(resCancel.data as CancelamentoLog[]);
      if (resLanc.data) setLancamentos(resLanc.data as FinanceiroLancamento[]);
      if (resTurnos.data) setTurnos(resTurnos.data as TurnoCaixaRelatorio[]);
      if (resVeiculos.data) setVeiculosLJ(resVeiculos.data as FilaVeiculoRelatorio[]);

      // Mapear nomes de clientes nas parcelas de crediário
      const clientesMap = new Map((resClientes.data || []).map(c => [c.id, c.nome]));
      const crediarioClienteMap = new Map((resCrediarios.data || []).map(cr => [cr.id, cr.cliente_id]));
      
      const parcelasComNomes = (resParcelas.data || []).map((p: any) => {
        const clienteId = crediarioClienteMap.get(p.crediario_id);
        const clienteNome = clienteId ? clientesMap.get(clienteId) : 'Cliente Fiado';
        return {
          ...p,
          cliente_nome: clienteNome || 'Cliente Fiado',
        };
      });
      setParcelas(parcelasComNomes as CrediarioParcelaRelatorio[]);

      // Mapear nomes de empresas conveniadas nas frotas e faturas
      const empresasMap = new Map((resEmpresas.data || []).map(e => [e.id, e.nome]));
      const frotasComNomes = (resFrotas.data || []).map((f: any) => ({
        ...f,
        empresa_nome: empresasMap.get(f.empresa_id) || 'Convênio',
      }));
      setLavagensFrota(frotasComNomes);

      const faturasComNomes = (resFaturas.data || []).map((ft: any) => ({
        ...ft,
        empresa_nome: empresasMap.get(ft.empresa_id) || 'Empresa Conveniada',
      }));
      setFaturasConvenio(faturasComNomes);

    } catch (err: any) {
      toast.error('Erro ao carregar relatórios: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, [periodo]);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  // Salvar Nova Compra
  const handleSalvarCompra = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(novaCompra.valor_total.replace(',', '.'));
    if (!novaCompra.fornecedor_nome.trim() || isNaN(val) || val <= 0) {
      toast.error('Informe o fornecedor e um valor válido.');
      return;
    }

    try {
      const compradorNome = profile?.username || user?.email || 'Administrador';
      const { error } = await supabase.from('compras_mercadorias').insert([{
        fornecedor: novaCompra.fornecedor_nome.trim(),
        numero_nota: novaCompra.numero_nota.trim() || null,
        categoria: novaCompra.categoria,
        valor_total: val,
        forma_pagamento: novaCompra.forma_pagamento,
        status_pagamento: 'pago',
        data_compra: novaCompra.data_compra,
        observacoes: novaCompra.observacoes.trim() || null,
        comprador_nome: compradorNome,
        itens: [],
      }]);

      if (error) throw error;

      // Lançar também como despesa no financeiro
      await supabase.from('financeiro_lancamentos').insert([{
        tipo: 'despesa',
        descricao: `Compra: ${novaCompra.fornecedor_nome.trim()} (NF ${novaCompra.numero_nota || 'S/N'})`,
        valor: val,
        data_competencia: novaCompra.data_compra,
        data_pagamento: novaCompra.data_compra,
        pago: true,
        observacao: novaCompra.observacoes || 'Lançamento automático de compras',
        created_by: user?.id,
      }]);

      toast.success('Compra de mercadorias registrada com sucesso!');
      setModalCompraAberto(false);
      setNovaCompra({
        fornecedor_nome: '',
        numero_nota: '',
        categoria: 'insumos',
        valor_total: '',
        forma_pagamento: 'pix',
        data_compra: new Date().toISOString().split('T')[0],
        observacoes: '',
      });
      carregarDados();
    } catch (err: any) {
      toast.error('Erro ao registrar compra: ' + err.message);
    }
  };

  // ── CÁLCULOS DE VENDAS ──────────────────────────────────────────────────────
  const vendasFiltradas = useMemo(() => {
    return vendas.filter(v => {
      const matchBusca =
        !buscaVendas ||
        v.id.toLowerCase().includes(buscaVendas.toLowerCase()) ||
        (v.observacao && v.observacao.toLowerCase().includes(buscaVendas.toLowerCase()));
      const matchTipo = filtroTipoVenda === 'all' || v.tipo === filtroTipoVenda;
      const matchForma = filtroFormaVenda === 'all' || v.forma_pagamento === filtroFormaVenda;
      return matchBusca && matchTipo && matchForma;
    });
  }, [vendas, buscaVendas, filtroTipoVenda, filtroFormaVenda]);

  const totalVendasValor = useMemo(() => {
    return vendasFiltradas.reduce((acc, v) => acc + (v.total || 0), 0);
  }, [vendasFiltradas]);

  const ticketMedioVendas = useMemo(() => {
    return vendasFiltradas.length ? totalVendasValor / vendasFiltradas.length : 0;
  }, [vendasFiltradas, totalVendasValor]);

  const vendasPorForma = useMemo(() => {
    const mapa: Record<string, number> = {};
    vendasFiltradas.forEach(v => {
      mapa[v.forma_pagamento] = (mapa[v.forma_pagamento] || 0) + v.total;
    });
    return Object.entries(mapa).map(([forma, valor]) => ({
      name: formaPagamentoLabels[forma] || forma,
      value: valor,
    }));
  }, [vendasFiltradas]);

  // ── CÁLCULOS DE CAIXA ────────────────────────────────────────────────────────
  const turnosFiltrados = useMemo(() => {
    return turnos.filter(t => {
      return (
        !buscaCaixa ||
        t.operador_nome.toLowerCase().includes(buscaCaixa.toLowerCase()) ||
        t.status.toLowerCase().includes(buscaCaixa.toLowerCase()) ||
        (t.observacoes && t.observacoes.toLowerCase().includes(buscaCaixa.toLowerCase()))
      );
    });
  }, [turnos, buscaCaixa]);

  const totalApuradoTurnos = useMemo(() => {
    return turnosFiltrados.reduce((acc, t) => acc + (t.saldo_apurado || 0), 0);
  }, [turnosFiltrados]);

  const totalDiferencaTurnos = useMemo(() => {
    return turnosFiltrados.reduce((acc, t) => acc + (t.diferenca || 0), 0);
  }, [turnosFiltrados]);

  // ── CÁLCULOS DE CANCELAMENTOS ───────────────────────────────────────────────
  const cancelamentosFiltrados = useMemo(() => {
    return cancelamentos.filter(c => {
      const desc = c.descricao || (c as any).descricao_item || '';
      const superv = c.autorizador_nome || (c as any).supervisor_nome || '';
      return (
        !buscaCancelamentos ||
        desc.toLowerCase().includes(buscaCancelamentos.toLowerCase()) ||
        c.motivo.toLowerCase().includes(buscaCancelamentos.toLowerCase()) ||
        superv.toLowerCase().includes(buscaCancelamentos.toLowerCase())
      );
    });
  }, [cancelamentos, buscaCancelamentos]);

  const totalCancelamentosValor = useMemo(() => {
    return cancelamentosFiltrados.reduce((acc, c) => acc + (c.valor || (c as any).valor_item || 0), 0);
  }, [cancelamentosFiltrados]);

  // ── CÁLCULOS DE CREDIÁRIO / FIADO ──────────────────────────────────────────
  const parcelasFiltradas = useMemo(() => {
    return parcelas.filter(p => {
      const cNome = p.cliente_nome || '';
      return (
        !buscaCrediario ||
        cNome.toLowerCase().includes(buscaCrediario.toLowerCase()) ||
        p.status.toLowerCase().includes(buscaCrediario.toLowerCase())
      );
    });
  }, [parcelas, buscaCrediario]);

  const totalCrediarioAberto = useMemo(() => {
    return parcelasFiltradas
      .filter(p => p.status === 'pendente' || p.status === 'vencido')
      .reduce((acc, p) => acc + (p.valor || 0), 0);
  }, [parcelasFiltradas]);

  const totalCrediarioQuitado = useMemo(() => {
    return parcelasFiltradas
      .filter(p => p.status === 'pago')
      .reduce((acc, p) => acc + (p.valor || 0), 0);
  }, [parcelasFiltradas]);

  const totalCrediarioVencido = useMemo(() => {
    return parcelasFiltradas
      .filter(p => p.status === 'vencido')
      .reduce((acc, p) => acc + (p.valor || 0), 0);
  }, [parcelasFiltradas]);

  // ── CÁLCULOS DE CONTAS A PAGAR ──────────────────────────────────────────────
  const comprasFiltradas = useMemo(() => {
    return compras.filter(c => {
      const fornec = (c as any).fornecedor || (c as any).fornecedor_nome || '';
      return (
        !buscaCompras ||
        fornec.toLowerCase().includes(buscaCompras.toLowerCase()) ||
        c.categoria.toLowerCase().includes(buscaCompras.toLowerCase()) ||
        (c.numero_nota && c.numero_nota.toLowerCase().includes(buscaCompras.toLowerCase()))
      );
    });
  }, [compras, buscaCompras]);

  const totalComprasValor = useMemo(() => {
    return comprasFiltradas.reduce((acc, c) => acc + (c.valor_total || 0), 0);
  }, [comprasFiltradas]);

  const despesasOperacionais = useMemo(() => {
    return lancamentos.filter(l => l.tipo === 'despesa');
  }, [lancamentos]);

  const totalDespesasOperacionais = useMemo(() => {
    return despesasOperacionais.reduce((acc, l) => acc + (l.valor || 0), 0);
  }, [despesasOperacionais]);

  const totalContasAPagar = useMemo(() => {
    return totalComprasValor + totalDespesasOperacionais;
  }, [totalComprasValor, totalDespesasOperacionais]);

  // ── CÁLCULOS DE CONTAS A RECEBER ────────────────────────────────────────────
  const receitasOperacionaisPendentes = useMemo(() => {
    return lancamentos.filter(l => l.tipo === 'receita' && !l.pago);
  }, [lancamentos]);

  const totalFaturasConvenioAbertas = useMemo(() => {
    return faturasConvenio
      .filter(f => f.status !== 'paga')
      .reduce((acc, f) => acc + (f.valor_total || 0), 0);
  }, [faturasConvenio]);

  const totalContasAReceber = useMemo(() => {
    return totalCrediarioAberto + totalFaturasConvenioAbertas;
  }, [totalCrediarioAberto, totalFaturasConvenioAbertas]);

  // ── CÁLCULOS DE LAVA-JATO ──────────────────────────────────────────────────
  const veiculosLJFiltrados = useMemo(() => {
    return veiculosLJ.filter(v => {
      return (
        !buscaLavaJato ||
        v.placa.toLowerCase().includes(buscaLavaJato.toLowerCase()) ||
        (v.cliente_nome && v.cliente_nome.toLowerCase().includes(buscaLavaJato.toLowerCase())) ||
        (v.modelo && v.modelo.toLowerCase().includes(buscaLavaJato.toLowerCase()))
      );
    });
  }, [veiculosLJ, buscaLavaJato]);

  const totalLavaJatoAvulso = useMemo(() => {
    return veiculosLJFiltrados.reduce((acc, v) => acc + (v.total || 0), 0);
  }, [veiculosLJFiltrados]);

  const totalLavaJatoFrotas = useMemo(() => {
    return lavagensFrota.reduce((acc, f) => acc + (f.valor || 0), 0);
  }, [lavagensFrota]);

  const totalGeralLavaJato = useMemo(() => {
    return totalLavaJatoAvulso + totalLavaJatoFrotas;
  }, [totalLavaJatoAvulso, totalLavaJatoFrotas]);

  // ── CÁLCULOS DE PLANILHA / DRE ─────────────────────────────────────────────
  const totalReceitaBrutaDRE = useMemo(() => {
    return totalVendasValor + totalLavaJatoFrotas;
  }, [totalVendasValor, totalLavaJatoFrotas]);

  const lucroLiquidoDRE = useMemo(() => {
    return totalReceitaBrutaDRE - totalContasAPagar;
  }, [totalReceitaBrutaDRE, totalContasAPagar]);

  const margemLiquidaDRE = useMemo(() => {
    return totalReceitaBrutaDRE > 0 ? (lucroLiquidoDRE / totalReceitaBrutaDRE) * 100 : 0;
  }, [lucroLiquidoDRE, totalReceitaBrutaDRE]);

  // ── EXPORTAÇÃO EXCEL (.xlsx) COMPLETA COM TODAS AS ABAS ─────────────────────
  const exportarExcelCompleto = () => {
    try {
      const wb = XLSX.utils.book_new();

      // 1. Aba DRE Consolidado
      const dreData = [
        ['DEMONSTRATIVO DE RESULTADO DO EXERCÍCIO (DRE) CONSOLIDADO'],
        ['Período:', periodo],
        ['Data da Emissão:', new Date().toLocaleString('pt-BR')],
        [],
        ['CONTA / INDICADOR', 'VALOR (R$)', 'PARTICIPAÇÃO (%)'],
        ['(+) RECEITA BRUTA OPERACIONAL', totalReceitaBrutaDRE.toFixed(2), '100.0%'],
        ['   - Vendas PDV (Mesas, Balcão, Delivery)', totalVendasValor.toFixed(2), ((totalVendasValor / (totalReceitaBrutaDRE || 1)) * 100).toFixed(1) + '%'],
        ['   - Faturamento Lava-Jato Frotas Conveniadas', totalLavaJatoFrotas.toFixed(2), ((totalLavaJatoFrotas / (totalReceitaBrutaDRE || 1)) * 100).toFixed(1) + '%'],
        [],
        ['(-) CUSTOS E DESPESAS OPERACIONAIS', (-totalContasAPagar).toFixed(2), ((totalContasAPagar / (totalReceitaBrutaDRE || 1)) * 100).toFixed(1) + '%'],
        ['   - Compras de Mercadorias e Insumos', (-totalComprasValor).toFixed(2), ((totalComprasValor / (totalReceitaBrutaDRE || 1)) * 100).toFixed(1) + '%'],
        ['   - Despesas Fixas e Operacionais', (-totalDespesasOperacionais).toFixed(2), ((totalDespesasOperacionais / (totalReceitaBrutaDRE || 1)) * 100).toFixed(1) + '%'],
        [],
        ['(=) RESULTADO LÍQUIDO DO PERÍODO', lucroLiquidoDRE.toFixed(2), margemLiquidaDRE.toFixed(1) + '%'],
        ['Índice de Margem Líquida', '', margemLiquidaDRE.toFixed(2) + '%'],
      ];
      const wsDRE = XLSX.utils.aoa_to_sheet(dreData);
      wsDRE['!cols'] = [{ wch: 45 }, { wch: 20 }, { wch: 18 }];
      XLSX.utils.book_append_sheet(wb, wsDRE, 'DRE Consolidado');

      // 2. Aba Vendas
      const vendasRows = vendasFiltradas.map(v => ({
        ID: v.id,
        Data: new Date(v.created_at).toLocaleString('pt-BR'),
        Tipo: tipoVendaLabels[v.tipo] || v.tipo,
        Forma_Pagamento: formaPagamentoLabels[v.forma_pagamento] || v.forma_pagamento,
        Total: v.total,
        Observação: v.observacao || '',
      }));
      const wsVendas = XLSX.utils.json_to_sheet(vendasRows.length ? vendasRows : [{ Mensagem: 'Sem registros' }]);
      wsVendas['!cols'] = [{ wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 18 }, { wch: 14 }, { wch: 30 }];
      XLSX.utils.book_append_sheet(wb, wsVendas, 'Vendas');

      // 3. Aba Fechamento de Caixa
      const caixaRows = turnosFiltrados.map(t => ({
        ID: t.id,
        Operador: t.operador_nome,
        Abertura: new Date(t.data_abertura).toLocaleString('pt-BR'),
        Fechamento: t.data_fechamento ? new Date(t.data_fechamento).toLocaleString('pt-BR') : 'Aberto',
        Saldo_Inicial: t.saldo_inicial,
        Saldo_Apurado: t.saldo_apurado,
        Saldo_Informado: t.saldo_informado,
        Diferença: t.diferenca,
        Status: t.status,
      }));
      const wsCaixa = XLSX.utils.json_to_sheet(caixaRows.length ? caixaRows : [{ Mensagem: 'Sem registros' }]);
      wsCaixa['!cols'] = [{ wch: 20 }, { wch: 18 }, { wch: 20 }, { wch: 20 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 12 }];
      XLSX.utils.book_append_sheet(wb, wsCaixa, 'Fechamento de Caixa');

      // 4. Aba Cancelamentos
      const cancelRows = cancelamentosFiltrados.map(c => ({
        Data: new Date(c.created_at).toLocaleString('pt-BR'),
        Tipo: c.tipo,
        Descrição: c.descricao || (c as any).descricao_item || '',
        Valor: c.valor || (c as any).valor_item || 0,
        Motivo: c.motivo,
        Operador: c.operador_nome || 'Caixa',
        Supervisor: c.autorizador_nome || (c as any).supervisor_nome || 'Admin',
      }));
      const wsCancel = XLSX.utils.json_to_sheet(cancelRows.length ? cancelRows : [{ Mensagem: 'Sem registros' }]);
      wsCancel['!cols'] = [{ wch: 20 }, { wch: 18 }, { wch: 30 }, { wch: 14 }, { wch: 30 }, { wch: 16 }, { wch: 16 }];
      XLSX.utils.book_append_sheet(wb, wsCancel, 'Cancelamentos');

      // 5. Aba Crediário
      const crediarioRows = parcelasFiltradas.map(p => ({
        ID: p.id,
        Cliente: p.cliente_nome,
        Parcela: `${p.numero}x`,
        Valor: p.valor,
        Vencimento: new Date(p.vencimento + 'T00:00:00').toLocaleDateString('pt-BR'),
        Status: p.status,
        Data_Pagamento: p.pago_em ? new Date(p.pago_em + 'T00:00:00').toLocaleDateString('pt-BR') : '—',
      }));
      const wsCred = XLSX.utils.json_to_sheet(crediarioRows.length ? crediarioRows : [{ Mensagem: 'Sem registros' }]);
      wsCred['!cols'] = [{ wch: 18 }, { wch: 25 }, { wch: 10 }, { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 16 }];
      XLSX.utils.book_append_sheet(wb, wsCred, 'Crediário');

      // 6. Aba Contas a Pagar
      const comprasRows = comprasFiltradas.map(c => ({
        Data: c.data_compra,
        Fornecedor: (c as any).fornecedor || (c as any).fornecedor_nome || '',
        Nota_Fiscal: c.numero_nota || 'S/N',
        Categoria: c.categoria,
        Valor: c.valor_total,
        Forma_Pagamento: c.forma_pagamento,
      }));
      const wsPagar = XLSX.utils.json_to_sheet(comprasRows.length ? comprasRows : [{ Mensagem: 'Sem registros' }]);
      wsPagar['!cols'] = [{ wch: 14 }, { wch: 28 }, { wch: 14 }, { wch: 18 }, { wch: 14 }, { wch: 16 }];
      XLSX.utils.book_append_sheet(wb, wsPagar, 'Contas a Pagar');

      // 7. Aba Contas a Receber
      const receberRows = parcelasFiltradas
        .filter(p => p.status !== 'pago')
        .map(p => ({
          Tipo: 'Crediário / Fiado',
          Cliente_Origem: p.cliente_nome,
          Vencimento: new Date(p.vencimento + 'T00:00:00').toLocaleDateString('pt-BR'),
          Valor: p.valor,
          Status: p.status === 'vencido' ? 'VENCIDO' : 'A Vencer',
        }));
      const wsReceber = XLSX.utils.json_to_sheet(receberRows.length ? receberRows : [{ Mensagem: 'Sem registros pendentes' }]);
      wsReceber['!cols'] = [{ wch: 20 }, { wch: 28 }, { wch: 14 }, { wch: 14 }, { wch: 14 }];
      XLSX.utils.book_append_sheet(wb, wsReceber, 'Contas a Receber');

      // 8. Aba Lava-Jato
      const ljRows = veiculosLJFiltrados.map(v => ({
        Placa: v.placa,
        Modelo: v.modelo || '',
        Cliente: v.cliente_nome || '',
        Telefone: v.cliente_telefone || '',
        Status: v.status,
        Total: v.total,
        Forma_Pagamento: v.forma_pagamento || '',
        Data_Entrada: new Date(v.created_at).toLocaleString('pt-BR'),
      }));
      const wsLJ = XLSX.utils.json_to_sheet(ljRows.length ? ljRows : [{ Mensagem: 'Sem registros' }]);
      wsLJ['!cols'] = [{ wch: 12 }, { wch: 20 }, { wch: 22 }, { wch: 16 }, { wch: 16 }, { wch: 12 }, { wch: 16 }, { wch: 20 }];
      XLSX.utils.book_append_sheet(wb, wsLJ, 'Lava-Jato');

      // Download do arquivo
      const dataStr = new Date().toISOString().split('T')[0];
      const nomeArquivo = `Relatorio_Completo_PDV_${dataStr}.xlsx`;
      const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
      const blob = new Blob([buf], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = nomeArquivo;
      a.click();
      URL.revokeObjectURL(url);

      toast.success('Planilha Excel (.xlsx) completa exportada com sucesso!');
    } catch (err: any) {
      toast.error('Erro ao gerar planilha Excel: ' + err.message);
    }
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* Cabeçalho da Central de Relatórios */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Central de Relatórios & Gerencial
              </h1>
              <Badge variant="outline" className="font-mono text-xs uppercase bg-primary/10 text-primary border-primary/20">
                Auditoria & DRE
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">
              Demonstrativos detalhados de crediário, caixa, cancelamentos, contas a pagar, receber, lava-jato e planilhas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-stretch md:self-auto">
            <Select value={periodo} onValueChange={setPeriodo}>
              <SelectTrigger className="w-36 h-9 text-xs">
                <Calendar className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hoje">Hoje</SelectItem>
                <SelectItem value="7dias">Últimos 7 dias</SelectItem>
                <SelectItem value="mes">Mês Atual</SelectItem>
                <SelectItem value="todos">Todo o Período</SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant="default"
              size="sm"
              className="h-9 gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
              onClick={exportarExcelCompleto}
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Exportar Excel (.xlsx)</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 text-xs"
              onClick={carregarDados}
              disabled={loading}
            >
              <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
              <span>Atualizar</span>
            </Button>
          </div>
        </div>

        {/* Abas dos Relatórios */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 w-full h-auto p-1 bg-muted">
            <TabsTrigger value="vendas" className="text-xs py-2 gap-1.5">
              <Receipt className="w-3.5 h-3.5 text-primary" />
              <span>Vendas</span>
            </TabsTrigger>
            <TabsTrigger value="caixa" className="text-xs py-2 gap-1.5">
              <Store className="w-3.5 h-3.5 text-emerald-500" />
              <span>Caixa</span>
            </TabsTrigger>
            <TabsTrigger value="cancelamentos" className="text-xs py-2 gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-destructive" />
              <span>Cancelamentos</span>
            </TabsTrigger>
            <TabsTrigger value="crediario" className="text-xs py-2 gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-indigo-500" />
              <span>Crediário</span>
            </TabsTrigger>
            <TabsTrigger value="contas_pagar" className="text-xs py-2 gap-1.5">
              <ArrowDownRight className="w-3.5 h-3.5 text-amber-500" />
              <span>A Pagar</span>
            </TabsTrigger>
            <TabsTrigger value="contas_receber" className="text-xs py-2 gap-1.5">
              <ArrowUpRight className="w-3.5 h-3.5 text-cyan-500" />
              <span>A Receber</span>
            </TabsTrigger>
            <TabsTrigger value="lavajato" className="text-xs py-2 gap-1.5">
              <Car className="w-3.5 h-3.5 text-blue-500" />
              <span>Lava-Jato</span>
            </TabsTrigger>
            <TabsTrigger value="planilha" className="text-xs py-2 gap-1.5">
              <Calculator className="w-3.5 h-3.5 text-purple-500" />
              <span>Planilha / DRE</span>
            </TabsTrigger>
          </TabsList>

          {/* ══════════════════════════════════════════════════════════════════════
              ABA 1: RELATÓRIO DE VENDAS
          ══════════════════════════════════════════════════════════════════════ */}
          <TabsContent value="vendas" className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <Card className="shadow-card">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs">Faturamento Total</CardDescription>
                  <CardTitle className="text-2xl font-bold text-primary">
                    R$ {totalVendasValor.toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground flex items-center gap-1">
                  <ArrowUpRight className="w-3.5 h-3.5 text-success" />
                  {vendasFiltradas.length} vendas registradas
                </CardContent>
              </Card>

              <Card className="shadow-card">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs">Ticket Médio</CardDescription>
                  <CardTitle className="text-2xl font-bold">
                    R$ {ticketMedioVendas.toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Média por pedido / atendimento
                </CardContent>
              </Card>

              <Card className="shadow-card">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs">Forma Predominante</CardDescription>
                  <CardTitle className="text-lg font-bold truncate">
                    {vendasPorForma.length ? vendasPorForma.sort((a,b) => b.value - a.value)[0].name : '—'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Maior volume de faturamento
                </CardContent>
              </Card>

              <Card className="shadow-card">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs">Volume no Período</CardDescription>
                  <CardTitle className="text-2xl font-bold text-foreground">
                    {vendasFiltradas.length}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Operações finalizadas no caixa
                </CardContent>
              </Card>
            </div>

            {/* Listagem de Vendas com Filtros */}
            <Card className="shadow-card">
              <CardHeader className="pb-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-semibold">Histórico de Vendas Realizadas</CardTitle>
                  <CardDescription className="text-xs">Registro consolidado de todos os atendimentos</CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <Select value={filtroTipoVenda} onValueChange={setFiltroTipoVenda}>
                    <SelectTrigger className="h-8 text-xs w-32">
                      <SelectValue placeholder="Canal" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos canais</SelectItem>
                      <SelectItem value="comanda">Comanda / Mesa</SelectItem>
                      <SelectItem value="lavajato">Lava-Jato</SelectItem>
                      <SelectItem value="delivery">Delivery</SelectItem>
                      <SelectItem value="balcao">Balcão</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select value={filtroFormaVenda} onValueChange={setFiltroFormaVenda}>
                    <SelectTrigger className="h-8 text-xs w-32">
                      <SelectValue placeholder="Pagamento" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todas formas</SelectItem>
                      <SelectItem value="dinheiro">Dinheiro</SelectItem>
                      <SelectItem value="pix">PIX</SelectItem>
                      <SelectItem value="cartao_credito">Crédito</SelectItem>
                      <SelectItem value="cartao_debito">Débito</SelectItem>
                      <SelectItem value="fiado">Fiado</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="relative max-w-sm">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input
                    placeholder="Filtrar por observação ou ID..."
                    value={buscaVendas}
                    onChange={e => setBuscaVendas(e.target.value)}
                    className="pl-8 h-8 text-xs"
                  />
                </div>

                <div className="rounded-md border border-border overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-muted text-muted-foreground uppercase font-semibold">
                      <tr>
                        <th className="px-3 py-2">Data/Hora</th>
                        <th className="px-3 py-2">Canal</th>
                        <th className="px-3 py-2">Forma de Pagamento</th>
                        <th className="px-3 py-2 text-right">Valor Total</th>
                        <th className="px-3 py-2">Observações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {vendasFiltradas.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="text-center py-6 text-muted-foreground">
                            Nenhuma venda localizada no período selecionado.
                          </td>
                        </tr>
                      ) : (
                        vendasFiltradas.slice(0, 50).map(v => (
                          <tr key={v.id} className="hover:bg-muted/50 transition-colors">
                            <td className="px-3 py-2 whitespace-nowrap font-mono text-[11px]">
                              {new Date(v.created_at).toLocaleString('pt-BR')}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <Badge variant="outline" className="text-[10px]">
                                {tipoVendaLabels[v.tipo] || v.tipo}
                              </Badge>
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap font-medium">
                              {formaPagamentoLabels[v.forma_pagamento] || v.forma_pagamento}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap font-bold text-right text-foreground">
                              R$ {v.total.toFixed(2)}
                            </td>
                            <td className="px-3 py-2 text-muted-foreground truncate max-w-xs">
                              {v.observacao || '—'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ══════════════════════════════════════════════════════════════════════
              ABA 2: RELATÓRIO DE FECHAMENTO DE CAIXA
          ══════════════════════════════════════════════════════════════════════ */}
          <TabsContent value="caixa" className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Card className="shadow-card">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs">Turnos Registrados</CardDescription>
                  <CardTitle className="text-2xl font-bold text-foreground">
                    {turnosFiltrados.length}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Aberturas e fechamentos de frente de caixa
                </CardContent>
              </Card>

              <Card className="shadow-card">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs">Total Apurado em Caixa</CardDescription>
                  <CardTitle className="text-2xl font-bold text-emerald-600">
                    R$ {totalApuradoTurnos.toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Soma de vendas computadas pelo sistema
                </CardContent>
              </Card>

              <Card className="shadow-card">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs">Saldo de Diferenças (Quebra/Sobra)</CardDescription>
                  <CardTitle className={cn(
                    "text-2xl font-bold",
                    totalDiferencaTurnos < 0 ? "text-destructive" : totalDiferencaTurnos > 0 ? "text-emerald-500" : "text-muted-foreground"
                  )}>
                    R$ {totalDiferencaTurnos.toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  {totalDiferencaTurnos < 0 ? 'Quebra de caixa identificada' : 'Sem divergências críticas'}
                </CardContent>
              </Card>
            </div>

            <Card className="shadow-card">
              <CardHeader className="pb-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-semibold">Histórico de Fechamento de Turnos</CardTitle>
                  <CardDescription className="text-xs">Detalhamento de abertura, sangrias, suprimentos e conferência física</CardDescription>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por operador ou status..."
                    value={buscaCaixa}
                    onChange={e => setBuscaCaixa(e.target.value)}
                    className="pl-8 h-8 text-xs"
                  />
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border border-border overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-muted text-muted-foreground uppercase font-semibold">
                      <tr>
                        <th className="px-3 py-2">Operador</th>
                        <th className="px-3 py-2">Abertura</th>
                        <th className="px-3 py-2">Fechamento</th>
                        <th className="px-3 py-2 text-right">Saldo Inicial</th>
                        <th className="px-3 py-2 text-right">Apurado</th>
                        <th className="px-3 py-2 text-right">Informado</th>
                        <th className="px-3 py-2 text-right">Diferença</th>
                        <th className="px-3 py-2 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {turnosFiltrados.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="text-center py-6 text-muted-foreground">
                            Nenhum registro de fechamento de caixa encontrado.
                          </td>
                        </tr>
                      ) : (
                        turnosFiltrados.map(t => (
                          <tr key={t.id} className="hover:bg-muted/50 transition-colors">
                            <td className="px-3 py-2 font-medium">{t.operador_nome}</td>
                            <td className="px-3 py-2 whitespace-nowrap font-mono text-[11px]">
                              {new Date(t.data_abertura).toLocaleString('pt-BR')}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap font-mono text-[11px]">
                              {t.data_fechamento ? new Date(t.data_fechamento).toLocaleString('pt-BR') : 'Ainda Aberto'}
                            </td>
                            <td className="px-3 py-2 text-right font-mono">
                              R$ {(t.saldo_inicial || 0).toFixed(2)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-bold text-foreground">
                              R$ {(t.saldo_apurado || 0).toFixed(2)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono">
                              R$ {(t.saldo_informado || 0).toFixed(2)}
                            </td>
                            <td className={cn(
                              "px-3 py-2 text-right font-mono font-bold",
                              (t.diferenca || 0) < 0 ? "text-destructive" : (t.diferenca || 0) > 0 ? "text-emerald-500" : "text-muted-foreground"
                            )}>
                              R$ {(t.diferenca || 0).toFixed(2)}
                            </td>
                            <td className="px-3 py-2 text-center">
                              <Badge variant={t.status === 'fechado' ? 'secondary' : 'default'} className="text-[10px]">
                                {t.status}
                              </Badge>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ══════════════════════════════════════════════════════════════════════
              ABA 3: RELATÓRIO DE CANCELAMENTOS E AUDITORIA
          ══════════════════════════════════════════════════════════════════════ */}
          <TabsContent value="cancelamentos" className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Card className="shadow-card border-destructive/20 bg-destructive/5">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs text-destructive/80">Total em Cancelamentos</CardDescription>
                  <CardTitle className="text-2xl font-bold text-destructive">
                    R$ {totalCancelamentosValor.toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  {cancelamentosFiltrados.length} ocorrências auditadas
                </CardContent>
              </Card>

              <Card className="shadow-card">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs">Média por Estorno</CardDescription>
                  <CardTitle className="text-2xl font-bold">
                    R$ {(cancelamentosFiltrados.length ? totalCancelamentosValor / cancelamentosFiltrados.length : 0).toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Impacto financeiro por cancelamento
                </CardContent>
              </Card>

              <Card className="shadow-card flex flex-col justify-center p-4">
                <div className="flex items-center gap-2 text-warning font-semibold text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Auditoria de Segurança Ativa</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Todos os cancelamentos exigem senha de supervisor e geram log imutável.
                </p>
              </Card>
            </div>

            <Card className="shadow-card">
              <CardHeader className="pb-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-semibold">Registro de Cancelamentos e Estornos</CardTitle>
                  <CardDescription className="text-xs">Itens, mesas, comandas ou serviços cancelados com justificativa</CardDescription>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por descrição, motivo ou supervisor..."
                    value={buscaCancelamentos}
                    onChange={e => setBuscaCancelamentos(e.target.value)}
                    className="pl-8 h-8 text-xs"
                  />
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border border-border overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-muted text-muted-foreground uppercase font-semibold">
                      <tr>
                        <th className="px-3 py-2">Data/Hora</th>
                        <th className="px-3 py-2">Tipo</th>
                        <th className="px-3 py-2">Item / Descrição</th>
                        <th className="px-3 py-2 text-right">Valor Estornado</th>
                        <th className="px-3 py-2">Motivo</th>
                        <th className="px-3 py-2">Operador</th>
                        <th className="px-3 py-2">Supervisor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {cancelamentosFiltrados.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="text-center py-6 text-muted-foreground">
                            Nenhum registro de cancelamento no período selecionado.
                          </td>
                        </tr>
                      ) : (
                        cancelamentosFiltrados.map(c => {
                          const badge = tipoCancelamentoBadge[c.tipo] || {
                            label: c.tipo,
                            className: 'bg-muted text-muted-foreground',
                          };
                          return (
                            <tr key={c.id} className="hover:bg-muted/50 transition-colors">
                              <td className="px-3 py-2 whitespace-nowrap font-mono text-[11px]">
                                {new Date(c.created_at).toLocaleString('pt-BR')}
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap">
                                <Badge variant="outline" className={cn('text-[10px]', badge.className)}>
                                  {badge.label}
                                </Badge>
                              </td>
                              <td className="px-3 py-2 font-medium">
                                {c.descricao || (c as any).descricao_item || '—'}
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap font-bold text-right text-destructive">
                                R$ {(c.valor || (c as any).valor_item || 0).toFixed(2)}
                              </td>
                              <td className="px-3 py-2 text-muted-foreground max-w-xs truncate">
                                {c.motivo}
                              </td>
                              <td className="px-3 py-2 text-muted-foreground">
                                {c.operador_nome || 'Caixa'}
                              </td>
                              <td className="px-3 py-2 font-medium text-foreground">
                                {c.autorizador_nome || (c as any).supervisor_nome || 'Admin'}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ══════════════════════════════════════════════════════════════════════
              ABA 4: RELATÓRIO DE CREDIÁRIO / FIADO
          ══════════════════════════════════════════════════════════════════════ */}
          <TabsContent value="crediario" className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Card className="shadow-card border-indigo-500/20 bg-indigo-500/5">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs text-indigo-600">Total a Receber (Em Aberto)</CardDescription>
                  <CardTitle className="text-2xl font-bold text-indigo-600">
                    R$ {totalCrediarioAberto.toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Parcelas pendentes de liquidação
                </CardContent>
              </Card>

              <Card className="shadow-card">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs">Total Quitado no Período</CardDescription>
                  <CardTitle className="text-2xl font-bold text-emerald-600">
                    R$ {totalCrediarioQuitado.toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Baixas efetuadas com sucesso
                </CardContent>
              </Card>

              <Card className="shadow-card border-destructive/20 bg-destructive/5">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs text-destructive">Inadimplência (Vencidas)</CardDescription>
                  <CardTitle className="text-2xl font-bold text-destructive">
                    R$ {totalCrediarioVencido.toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Parcelas com prazo expirado
                </CardContent>
              </Card>
            </div>

            <Card className="shadow-card">
              <CardHeader className="pb-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-semibold">Carteira de Parcelas de Crediário</CardTitle>
                  <CardDescription className="text-xs">Controle de vencimentos e quitações por cliente</CardDescription>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por cliente ou status..."
                    value={buscaCrediario}
                    onChange={e => setBuscaCrediario(e.target.value)}
                    className="pl-8 h-8 text-xs"
                  />
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border border-border overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-muted text-muted-foreground uppercase font-semibold">
                      <tr>
                        <th className="px-3 py-2">Cliente</th>
                        <th className="px-3 py-2">Parcela</th>
                        <th className="px-3 py-2 text-right">Valor</th>
                        <th className="px-3 py-2">Vencimento</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Data Baixa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {parcelasFiltradas.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-center py-6 text-muted-foreground">
                            Nenhuma parcela de crediário encontrada no período.
                          </td>
                        </tr>
                      ) : (
                        parcelasFiltradas.map(p => (
                          <tr key={p.id} className="hover:bg-muted/50 transition-colors">
                            <td className="px-3 py-2 font-medium">{p.cliente_nome}</td>
                            <td className="px-3 py-2 font-mono">{p.numero}ª Parcela</td>
                            <td className="px-3 py-2 text-right font-bold text-foreground">
                              R$ {p.valor.toFixed(2)}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap font-mono">
                              {new Date(p.vencimento + 'T00:00:00').toLocaleDateString('pt-BR')}
                            </td>
                            <td className="px-3 py-2">
                              <Badge
                                variant={p.status === 'pago' ? 'default' : p.status === 'vencido' ? 'destructive' : 'outline'}
                                className="text-[10px]"
                              >
                                {p.status.toUpperCase()}
                              </Badge>
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">
                              {p.pago_em ? new Date(p.pago_em + 'T00:00:00').toLocaleDateString('pt-BR') : '—'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ══════════════════════════════════════════════════════════════════════
              ABA 5: RELATÓRIO DE CONTAS A PAGAR & COMPRAS
          ══════════════════════════════════════════════════════════════════════ */}
          <TabsContent value="contas_pagar" className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Card className="shadow-card border-amber-500/20 bg-amber-500/5">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs text-amber-600">Total Contas a Pagar / Pagas</CardDescription>
                  <CardTitle className="text-2xl font-bold text-amber-600">
                    R$ {totalContasAPagar.toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Insumos + despesas fixas/variáveis
                </CardContent>
              </Card>

              <Card className="shadow-card">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs">Compras de Mercadorias</CardDescription>
                  <CardTitle className="text-2xl font-bold">
                    R$ {totalComprasValor.toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  {comprasFiltradas.length} notas de insumos cadastradas
                </CardContent>
              </Card>

              <Card className="shadow-card flex flex-col justify-center items-start p-4">
                <p className="text-xs text-muted-foreground mb-2">Entrada de Insumos & Reposição</p>
                <Button
                  size="sm"
                  className="w-full gap-1.5 bg-amber-500 text-white hover:bg-amber-600"
                  onClick={() => setModalCompraAberto(true)}
                >
                  <Plus className="w-4 h-4" />
                  Registrar Nova Compra
                </Button>
              </Card>
            </div>

            <Card className="shadow-card">
              <CardHeader className="pb-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-semibold">Notas e Compras de Fornecedores</CardTitle>
                  <CardDescription className="text-xs">Despesas com carnes, bebidas, produtos de limpeza automotiva e embalagens</CardDescription>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por fornecedor ou categoria..."
                    value={buscaCompras}
                    onChange={e => setBuscaCompras(e.target.value)}
                    className="pl-8 h-8 text-xs"
                  />
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border border-border overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-muted text-muted-foreground uppercase font-semibold">
                      <tr>
                        <th className="px-3 py-2">Data</th>
                        <th className="px-3 py-2">Fornecedor</th>
                        <th className="px-3 py-2">Nota Fiscal</th>
                        <th className="px-3 py-2">Categoria</th>
                        <th className="px-3 py-2 text-right">Valor Total</th>
                        <th className="px-3 py-2">Pagamento</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {comprasFiltradas.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-center py-6 text-muted-foreground">
                            Nenhuma compra de mercadorias localizada.
                          </td>
                        </tr>
                      ) : (
                        comprasFiltradas.map(c => (
                          <tr key={c.id} className="hover:bg-muted/50 transition-colors">
                            <td className="px-3 py-2 whitespace-nowrap font-mono text-[11px]">{c.data_compra}</td>
                            <td className="px-3 py-2 font-medium">{(c as any).fornecedor || (c as any).fornecedor_nome || '—'}</td>
                            <td className="px-3 py-2 font-mono text-muted-foreground">{c.numero_nota || 'S/N'}</td>
                            <td className="px-3 py-2">
                              <Badge variant="outline" className="text-[10px] capitalize">
                                {c.categoria}
                              </Badge>
                            </td>
                            <td className="px-3 py-2 font-bold text-right text-foreground">
                              R$ {c.valor_total.toFixed(2)}
                            </td>
                            <td className="px-3 py-2 capitalize text-muted-foreground">
                              {c.forma_pagamento}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ══════════════════════════════════════════════════════════════════════
              ABA 6: RELATÓRIO DE CONTAS A RECEBER
          ══════════════════════════════════════════════════════════════════════ */}
          <TabsContent value="contas_receber" className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Card className="shadow-card border-cyan-500/20 bg-cyan-500/5">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs text-cyan-600">Total a Receber Global</CardDescription>
                  <CardTitle className="text-2xl font-bold text-cyan-600">
                    R$ {totalContasAReceber.toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Crediário de clientes + faturas de frotas
                </CardContent>
              </Card>

              <Card className="shadow-card">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs">Faturas de Convênios Abertas</CardDescription>
                  <CardTitle className="text-2xl font-bold">
                    R$ {totalFaturasConvenioAbertas.toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Faturamento de empresas conveniadas
                </CardContent>
              </Card>

              <Card className="shadow-card">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs">Crediário a Vencer</CardDescription>
                  <CardTitle className="text-2xl font-bold text-indigo-500">
                    R$ {totalCrediarioAberto.toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Parcelas a prazo emitidas no balcão
                </CardContent>
              </Card>
            </div>

            <Card className="shadow-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold">Faturas Corporativas de Convênios & Frotas</CardTitle>
                <CardDescription className="text-xs">Cobranças mensais emitidas para empresas conveniadas</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border border-border overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-muted text-muted-foreground uppercase font-semibold">
                      <tr>
                        <th className="px-3 py-2">Empresa Conveniada</th>
                        <th className="px-3 py-2">Mês Ref.</th>
                        <th className="px-3 py-2">Vencimento</th>
                        <th className="px-3 py-2 text-center">Lavagens</th>
                        <th className="px-3 py-2 text-right">Valor Total</th>
                        <th className="px-3 py-2 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {faturasConvenio.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-center py-6 text-muted-foreground">
                            Nenhuma fatura corporativa gerada até o momento.
                          </td>
                        </tr>
                      ) : (
                        faturasConvenio.map(f => (
                          <tr key={f.id} className="hover:bg-muted/50 transition-colors">
                            <td className="px-3 py-2 font-medium">{f.empresa_nome}</td>
                            <td className="px-3 py-2 font-mono">{f.mes_referencia}</td>
                            <td className="px-3 py-2 font-mono">
                              {f.data_vencimento ? new Date(f.data_vencimento + 'T00:00:00').toLocaleDateString('pt-BR') : '—'}
                            </td>
                            <td className="px-3 py-2 text-center font-bold">{f.quantidade_lavagens}</td>
                            <td className="px-3 py-2 text-right font-bold text-foreground">
                              R$ {f.valor_total.toFixed(2)}
                            </td>
                            <td className="px-3 py-2 text-center">
                              <Badge variant={f.status === 'paga' ? 'default' : 'outline'} className="text-[10px]">
                                {f.status.toUpperCase()}
                              </Badge>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ══════════════════════════════════════════════════════════════════════
              ABA 7: RELATÓRIO DO LAVA-JATO & PRODUTIVIDADE
          ══════════════════════════════════════════════════════════════════════ */}
          <TabsContent value="lavajato" className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Card className="shadow-card border-blue-500/20 bg-blue-500/5">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs text-blue-600">Faturamento Geral Lava-Jato</CardDescription>
                  <CardTitle className="text-2xl font-bold text-blue-600">
                    R$ {totalGeralLavaJato.toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Avulsos (R$ {totalLavaJatoAvulso.toFixed(2)}) + Frotas (R$ {totalLavaJatoFrotas.toFixed(2)})
                </CardContent>
              </Card>

              <Card className="shadow-card">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs">Veículos Atendidos</CardDescription>
                  <CardTitle className="text-2xl font-bold">
                    {veiculosLJFiltrados.length + lavagensFrota.length}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Lavagens avulsas e conveniadas
                </CardContent>
              </Card>

              <Card className="shadow-card">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs">Ticket Médio do Lava-Jato</CardDescription>
                  <CardTitle className="text-2xl font-bold">
                    R$ {((veiculosLJFiltrados.length ? totalLavaJatoAvulso / veiculosLJFiltrados.length : 0)).toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Valor médio por veículo lavado
                </CardContent>
              </Card>
            </div>

            <Card className="shadow-card">
              <CardHeader className="pb-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-semibold">Histórico de Atendimentos Veiculares</CardTitle>
                  <CardDescription className="text-xs">Veículos que passaram pelo pátio de lavagem no período</CardDescription>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por placa, modelo ou cliente..."
                    value={buscaLavaJato}
                    onChange={e => setBuscaLavaJato(e.target.value)}
                    className="pl-8 h-8 text-xs"
                  />
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border border-border overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-muted text-muted-foreground uppercase font-semibold">
                      <tr>
                        <th className="px-3 py-2">Placa</th>
                        <th className="px-3 py-2">Veículo</th>
                        <th className="px-3 py-2">Cliente</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2 text-right">Total</th>
                        <th className="px-3 py-2">Data/Hora</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {veiculosLJFiltrados.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-center py-6 text-muted-foreground">
                            Nenhum veículo atendido no período selecionado.
                          </td>
                        </tr>
                      ) : (
                        veiculosLJFiltrados.map(v => (
                          <tr key={v.id} className="hover:bg-muted/50 transition-colors">
                            <td className="px-3 py-2 font-mono font-bold uppercase">{v.placa}</td>
                            <td className="px-3 py-2">{v.modelo || '—'} {v.cor ? `(${v.cor})` : ''}</td>
                            <td className="px-3 py-2">{v.cliente_nome || 'Cliente Balcão'}</td>
                            <td className="px-3 py-2">
                              <Badge variant="outline" className="text-[10px] capitalize">
                                {v.status}
                              </Badge>
                            </td>
                            <td className="px-3 py-2 text-right font-bold text-foreground">
                              R$ {v.total.toFixed(2)}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap font-mono text-[11px]">
                              {new Date(v.created_at).toLocaleString('pt-BR')}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ══════════════════════════════════════════════════════════════════════
              ABA 8: PLANILHA GERENCIAL & DRE EXECUTIVO
          ══════════════════════════════════════════════════════════════════════ */}
          <TabsContent value="planilha" className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <Card className="shadow-card">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs">Receita Bruta Total</CardDescription>
                  <CardTitle className="text-2xl font-bold text-primary">
                    R$ {totalReceitaBrutaDRE.toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Faturamento de todos os setores
                </CardContent>
              </Card>

              <Card className="shadow-card">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs">Total de Custos & Despesas</CardDescription>
                  <CardTitle className="text-2xl font-bold text-destructive">
                    R$ {totalContasAPagar.toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Compras de insumos + despesas
                </CardContent>
              </Card>

              <Card className="shadow-card">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs">Lucro Líquido Operacional</CardDescription>
                  <CardTitle className={cn(
                    "text-2xl font-bold",
                    lucroLiquidoDRE >= 0 ? "text-emerald-500" : "text-destructive"
                  )}>
                    R$ {lucroLiquidoDRE.toFixed(2)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Receita menos custos operacionais
                </CardContent>
              </Card>

              <Card className="shadow-card">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardDescription className="text-xs">Margem Líquida %</CardDescription>
                  <CardTitle className="text-2xl font-bold text-foreground">
                    {margemLiquidaDRE.toFixed(1)}%
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 text-xs text-muted-foreground">
                  Eficiência e rentabilidade do negócio
                </CardContent>
              </Card>
            </div>

            {/* DRE Formatado */}
            <Card className="shadow-card">
              <CardHeader className="pb-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-semibold">
                    Demonstrativo do Resultado do Exercício (DRE Sintético)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Estrutura contábil padrão para tomada de decisões gerenciais
                  </CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 text-xs bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300"
                  onClick={exportarExcelCompleto}
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar Pasta de Trabalho Excel (.xlsx)
                </Button>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border border-border p-4 bg-muted/20 space-y-4">
                  <div className="flex justify-between items-center py-2 border-b border-border font-bold text-sm">
                    <span className="text-primary">(+) RECEITA OPERACIONAL BRUTA</span>
                    <span className="font-mono text-primary">R$ {totalReceitaBrutaDRE.toFixed(2)}</span>
                  </div>

                  <div className="pl-4 space-y-2 text-xs">
                    <div className="flex justify-between items-center text-muted-foreground">
                      <span>• Vendas PDV (Lanchonete, Comandas, Balcão, Delivery)</span>
                      <span className="font-mono">R$ {totalVendasValor.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center text-muted-foreground">
                      <span>• Faturamento Frotas & Convênios Lava-Jato</span>
                      <span className="font-mono">R$ {totalLavaJatoFrotas.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center py-2 border-b border-border font-bold text-sm text-destructive">
                    <span>(-) CUSTOS E DESPESAS OPERACIONAIS TOTAIS</span>
                    <span className="font-mono">- R$ {totalContasAPagar.toFixed(2)}</span>
                  </div>

                  <div className="pl-4 space-y-2 text-xs">
                    <div className="flex justify-between items-center text-muted-foreground">
                      <span>• Compras de Mercadorias e Insumos (CMV)</span>
                      <span className="font-mono text-destructive">- R$ {totalComprasValor.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center text-muted-foreground">
                      <span>• Despesas Operacionais e Administrativas</span>
                      <span className="font-mono text-destructive">- R$ {totalDespesasOperacionais.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center py-3 border-t-2 border-border font-extrabold text-base">
                    <span>(=) LUCRO LÍQUIDO OPERACIONAL</span>
                    <span className={cn(
                      "font-mono text-lg",
                      lucroLiquidoDRE >= 0 ? "text-emerald-600" : "text-destructive"
                    )}>
                      R$ {lucroLiquidoDRE.toFixed(2)}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Modal Registrar Nova Compra */}
      <Dialog open={modalCompraAberto} onOpenChange={setModalCompraAberto}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-amber-500" />
              Registrar Compra de Mercadoria / Insumo
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSalvarCompra} className="space-y-3 pt-2">
            <div className="space-y-1">
              <Label className="text-xs">Fornecedor / Razão Social *</Label>
              <Input
                value={novaCompra.fornecedor_nome}
                onChange={e => setNovaCompra({ ...novaCompra, fornecedor_nome: e.target.value })}
                placeholder="Ex: Distribuidora Central, Cervejaria Ambev..."
                required
                className="h-8 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Número da Nota Fiscal (NF)</Label>
                <Input
                  value={novaCompra.numero_nota}
                  onChange={e => setNovaCompra({ ...novaCompra, numero_nota: e.target.value })}
                  placeholder="Ex: NF-12345"
                  className="h-8 text-xs font-mono"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Categoria</Label>
                <Select
                  value={novaCompra.categoria}
                  onValueChange={v => setNovaCompra({ ...novaCompra, categoria: v })}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="insumos">Insumos de Cozinha</SelectItem>
                    <SelectItem value="bebidas">Bebidas e Cervejas</SelectItem>
                    <SelectItem value="carnes">Carnes e Frios</SelectItem>
                    <SelectItem value="limpeza_lavajato">Química Lava-Jato</SelectItem>
                    <SelectItem value="embalagens">Embalagens Delivery</SelectItem>
                    <SelectItem value="outros">Outros</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Valor Total (R$) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={novaCompra.valor_total}
                  onChange={e => setNovaCompra({ ...novaCompra, valor_total: e.target.value })}
                  placeholder="0,00"
                  required
                  className="h-8 text-xs font-bold font-mono"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Data da Compra</Label>
                <Input
                  type="date"
                  value={novaCompra.data_compra}
                  onChange={e => setNovaCompra({ ...novaCompra, data_compra: e.target.value })}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Forma de Pagamento</Label>
              <Select
                value={novaCompra.forma_pagamento}
                onValueChange={v => setNovaCompra({ ...novaCompra, forma_pagamento: v })}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pix">PIX</SelectItem>
                  <SelectItem value="dinheiro">Dinheiro</SelectItem>
                  <SelectItem value="boleto">Boleto Bancário</SelectItem>
                  <SelectItem value="cartao_credito">Cartão de Crédito</SelectItem>
                  <SelectItem value="transferencia">Transferência Bancária</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Observações / Detalhes dos Itens</Label>
              <Textarea
                value={novaCompra.observacoes}
                onChange={e => setNovaCompra({ ...novaCompra, observacoes: e.target.value })}
                placeholder="Ex: 10 caixas de cerveja, 5 galões de cera..."
                rows={2}
                className="text-xs"
              />
            </div>

            <DialogFooter className="pt-2 gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setModalCompraAberto(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                size="sm"
                className="bg-amber-500 hover:bg-amber-600 text-white"
              >
                Salvar Compra
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
};

export default RelatoriosPage;
