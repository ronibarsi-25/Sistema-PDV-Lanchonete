import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/db/supabase';
import { useAuth } from '@/contexts/AuthContext';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AdminPasswordDialog } from '@/components/auth/AdminPasswordDialog';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import { ThermalReceiptModal, ThermalReceiptData } from '@/components/pdv/ThermalReceiptModal';
import type {
  Produto,
  Servico,
  Cliente,
  TurnoCaixa,
  PagamentoForma,
  Comanda,
  Mesa,
  EmpresaConfig,
} from '@/types/types';
import {
  ShoppingCart,
  Search,
  Plus,
  Minus,
  Trash2,
  DollarSign,
  CreditCard,
  QrCode,
  Printer,
  KeyRound,
  ShieldAlert,
  ArrowUpRight,
  ArrowDownRight,
  Lock,
  Unlock,
  CheckCircle2,
  AlertCircle,
  Car,
  UtensilsCrossed,
  Layers,
  Receipt,
  User,
  X,
  FileText,
  RotateCcw,
} from 'lucide-react';

interface CartItem {
  id: string;
  referenciaId?: string;
  nome: string;
  tipo: 'produto' | 'servico';
  preco: number;
  quantidade: number;
  categoria?: string;
}

export const PDVPage: React.FC = () => {
  const { profile } = useAuth();

  // Estados de catálogo e dados
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [comandasAbertas, setComandasAbertas] = useState<any[]>([]);
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [loadingDados, setLoadingDados] = useState(false);

  // Estados de Turno
  const [turnoAtual, setTurnoAtual] = useState<TurnoCaixa | null>(null);
  const [loadingTurno, setLoadingTurno] = useState(true);
  const [modalAbrirTurno, setModalAbrirTurno] = useState(false);
  const [modalFecharTurno, setModalFecharTurno] = useState(false);
  const [modalMovimentacao, setModalMovimentacao] = useState<'suprimento' | 'sangria' | null>(null);

  // Campos de Turno
  const [fundoTroco, setFundoTroco] = useState('100.00');
  const [obsTurno, setObsTurno] = useState('');
  const [valorMovimentacao, setValorMovimentacao] = useState('');
  const [motivoMovimentacao, setMotivoMovimentacao] = useState('');

  // Conferência de Fechamento de Turno
  const [contagemDinheiro, setContagemDinheiro] = useState('');
  const [contagemPix, setContagemPix] = useState('');
  const [contagemCartao, setContagemCartao] = useState('');
  const [resumoFechamento, setResumoFechamento] = useState<TurnoCaixa | null>(null);

  // Estados do Carrinho / Venda Atual
  const [carrinho, setCarrinho] = useState<CartItem[]>([]);
  const [categoriaAtiva, setCategoriaAtiva] = useState<string>('todos');
  const [busca, setBusca] = useState('');
  const [clienteId, setClienteId] = useState<string>('nenhum');
  const [formaPagamento, setFormaPagamento] = useState<PagamentoForma>('dinheiro');
  const [valorRecebido, setValorRecebido] = useState<string>('');
  const [desconto, setDesconto] = useState<string>('0');
  const [comandaOrigemId, setComandaOrigemId] = useState<string | null>(null);
  const [mesaOrigemId, setMesaOrigemId] = useState<string | null>(null);

  // Estados de Cancelamento com Senha de Administrador
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<{
    tipo: 'item_pdv' | 'venda_estorno';
    descricao: string;
    valor: number;
    itemId?: string;
  } | null>(null);

  // Modal de Cupom de Venda Finalizada
  const [vendaFinalizada, setVendaFinalizada] = useState<{
    id: string;
    numeroVenda: string;
    dataHora: string;
    itens: CartItem[];
    subtotal: number;
    desconto: number;
    total: number;
    formaPagamento: string;
    valorRecebido?: number;
    troco?: number;
    clienteNome?: string;
    operadorNome: string;
  } | null>(null);

  const [empresaConfig, setEmpresaConfig] = useState<EmpresaConfig | null>(null);
  const [thermalData, setThermalData] = useState<ThermalReceiptData | null>(null);
  const [showThermalModal, setShowThermalModal] = useState(false);

  const isAdmin = profile?.role === 'admin' || (profile?.role as string) === 'gerente';

  // 1. Carregar dados iniciais e verificar turno
  useEffect(() => {
    carregarTurno();
    carregarCatalogo();
    carregarEmpresaConfig();
  }, []);

  const carregarEmpresaConfig = async () => {
    const { data } = await supabase.from('empresa_config').select('*').maybeSingle();
    if (data) setEmpresaConfig(data as EmpresaConfig);
  };

  const carregarTurno = async () => {
    setLoadingTurno(true);
    const { data } = await supabase
      .from('turnos_caixa')
      .select('*')
      .eq('status', 'aberto')
      .order('data_abertura', { ascending: false })
      .limit(1)
      .maybeSingle();

    setTurnoAtual(data as TurnoCaixa | null);
    setLoadingTurno(false);
  };

  const carregarCatalogo = async () => {
    setLoadingDados(true);
    const [pRes, sRes, cRes, comRes, mRes] = await Promise.all([
      supabase.from('produtos').select('*').eq('ativo', true).order('nome'),
      supabase.from('servicos').select('*').eq('ativo', true).order('nome'),
      supabase.from('clientes').select('*').order('nome'),
      supabase.from('comandas').select('*, comanda_itens(*)').eq('status', 'aberto'),
      supabase.from('mesas').select('*').order('numero'),
    ]);

    if (pRes.data) setProdutos(pRes.data as Produto[]);
    if (sRes.data) setServicos(sRes.data as Servico[]);
    if (cRes.data) setClientes(cRes.data as Cliente[]);
    if (comRes.data) setComandasAbertas(comRes.data);
    if (mRes.data) setMesas(mRes.data as Mesa[]);
    setLoadingDados(false);
  };

  // 2. Ações de Turno
  const handleAbrirTurno = async () => {
    const saldo = parseFloat(fundoTroco) || 0;
    const operadorNome = profile?.username || profile?.email?.split('@')[0] || 'Operador';

    const { data, error } = await supabase.from('turnos_caixa').insert([{
      operador_id: profile?.id || null,
      operador_nome: operadorNome,
      saldo_inicial: saldo,
      status: 'aberto',
      observacoes: obsTurno || null,
    }]).select().single();

    if (error) {
      toast.error('Erro ao abrir turno: ' + error.message);
      return;
    }

    toast.success(`Turno aberto com sucesso! Fundo de troco: R$ ${saldo.toFixed(2)}`);
    setTurnoAtual(data as TurnoCaixa);
    setModalAbrirTurno(false);
  };

  const handleMovimentacaoTurno = async () => {
    if (!turnoAtual) return;
    const valor = parseFloat(valorMovimentacao);
    if (isNaN(valor) || valor <= 0) {
      toast.error('Informe um valor válido maior que zero.');
      return;
    }
    if (!motivoMovimentacao.trim()) {
      toast.error('Informe o motivo da movimentação.');
      return;
    }

    const operadorNome = profile?.username || profile?.email?.split('@')[0] || 'Operador';
    const tipo = modalMovimentacao!;

    // Inserir registro na tabela movimentacoes_turno
    const { error: movErr } = await supabase.from('movimentacoes_turno').insert([{
      turno_id: turnoAtual.id,
      tipo,
      valor,
      motivo: motivoMovimentacao.trim(),
      operador_nome: operadorNome,
    }]);

    if (movErr) {
      toast.error('Erro ao registrar movimentação: ' + movErr.message);
      return;
    }

    // Atualizar acumulador no turno
    const updates: any = {};
    if (tipo === 'suprimento') {
      updates.total_suprimentos = (Number(turnoAtual.total_suprimentos) || 0) + valor;
    } else {
      updates.total_sangrias = (Number(turnoAtual.total_sangrias) || 0) + valor;
    }

    await supabase.from('turnos_caixa').update(updates).eq('id', turnoAtual.id);

    // Também lançar no fluxo de caixa se for sangria/suprimento
    await supabase.from('financeiro_lancamentos').insert([{
      tipo: tipo === 'suprimento' ? 'receita' : 'despesa',
      descricao: `${tipo === 'suprimento' ? 'Suprimento de Caixa' : 'Sangria de Caixa'}: ${motivoMovimentacao.trim()}`,
      valor,
      data_competencia: new Date().toISOString().split('T')[0],
      data_pagamento: new Date().toISOString(),
      pago: true,
      observacao: `Turno ID: ${turnoAtual.id}`,
    }]);

    toast.success(`${tipo === 'suprimento' ? 'Suprimento' : 'Sangria'} de R$ ${valor.toFixed(2)} realizado!`);
    setModalMovimentacao(null);
    setValorMovimentacao('');
    setMotivoMovimentacao('');
    await carregarTurno();
  };

  const handleConcluirFechamentoTurno = async () => {
    if (!turnoAtual) return;
    const vDinheiro = parseFloat(contagemDinheiro) || 0;
    const vPix = parseFloat(contagemPix) || 0;
    const vCartao = parseFloat(contagemCartao) || 0;
    const saldoInformado = vDinheiro + vPix + vCartao;

    const saldoEsperado = (Number(turnoAtual.saldo_inicial) || 0) +
      (Number(turnoAtual.total_vendas_dinheiro) || 0) +
      (Number(turnoAtual.total_vendas_pix) || 0) +
      (Number(turnoAtual.total_vendas_cartao) || 0) +
      (Number(turnoAtual.total_suprimentos) || 0) -
      (Number(turnoAtual.total_sangrias) || 0);

    const diferenca = saldoInformado - saldoEsperado;

    const { data, error } = await supabase.from('turnos_caixa').update({
      status: 'fechado',
      data_fechamento: new Date().toISOString(),
      saldo_apurado: saldoEsperado,
      saldo_informado: saldoInformado,
      diferenca,
    }).eq('id', turnoAtual.id).select().single();

    if (error) {
      toast.error('Erro ao fechar turno: ' + error.message);
      return;
    }

    toast.success('Turno de caixa fechado com sucesso!');
    setResumoFechamento(data as TurnoCaixa);
    setTurnoAtual(null);
    setModalFecharTurno(false);
  };

  // 3. Ações de Venda & Carrinho
  const adicionarAoCarrinho = (item: Produto | Servico, tipo: 'produto' | 'servico') => {
    setCarrinho((prev) => {
      const idx = prev.findIndex((i) => i.id === item.id && i.tipo === tipo);
      if (idx >= 0) {
        const next = [...prev];
        next[idx].quantidade += 1;
        return next;
      }
      const preco = tipo === 'produto' ? (item as Produto).preco_venda : (item as Servico).preco_venda;
      return [
        ...prev,
        {
          id: item.id,
          nome: item.nome,
          tipo,
          preco,
          quantidade: 1,
          categoria: tipo === 'produto' ? (item as Produto).categoria : 'Lava-Jato',
        },
      ];
    });
  };

  const puxarComandaParaPDV = (comanda: any) => {
    if (!comanda.comanda_itens || comanda.comanda_itens.length === 0) {
      toast.warning('Esta comanda não possui itens para cobrança.');
      return;
    }

    const novosItens: CartItem[] = comanda.comanda_itens.map((it: any) => ({
      id: it.produto_id || it.id,
      referenciaId: it.id,
      nome: it.produto_nome || 'Item Comanda',
      tipo: 'produto',
      preco: Number(it.preco_unitario) || 0,
      quantidade: Number(it.quantidade) || 1,
      categoria: 'Comanda',
    }));

    setCarrinho(novosItens);
    setComandaOrigemId(comanda.id);
    if (comanda.mesa_id) setMesaOrigemId(comanda.mesa_id);
    if (comanda.cliente_id) setClienteId(comanda.cliente_id);
    toast.success(`Comanda ${comanda.codigo || comanda.id.slice(0, 5)} carregada no PDV!`);
  };

  const alterarQuantidade = (index: number, delta: number) => {
    setCarrinho((prev) => {
      const next = [...prev];
      const novaQtd = next[index].quantidade + delta;
      if (novaQtd <= 0) {
        // Tentar remover item
        solicitarCancelamentoItem(next[index]);
        return prev;
      }
      next[index].quantidade = novaQtd;
      return next;
    });
  };

  // 4. Fluxo de Cancelamento com Senha de Administrador
  const solicitarCancelamentoItem = (item: CartItem) => {
    // Se o usuário já for admin ou gerente, pode remover direto ou confirmar com senha
    setCancelTarget({
      tipo: 'item_pdv',
      descricao: `${item.quantidade}x ${item.nome}`,
      valor: item.preco * item.quantidade,
      itemId: item.id,
    });
    setCancelModalOpen(true);
  };

  const solicitarCancelamentoVenda = () => {
    if (carrinho.length === 0) return;
    setCancelTarget({
      tipo: 'venda_estorno',
      descricao: `Cancelamento de Venda em Aberto (${carrinho.length} itens)`,
      valor: totalLiquido,
    });
    setCancelModalOpen(true);
  };

  const confirmarCancelamentoAposSenha = () => {
    if (!cancelTarget) return;

    if (cancelTarget.tipo === 'item_pdv' && cancelTarget.itemId) {
      setCarrinho((prev) => prev.filter((i) => i.id !== cancelTarget.itemId));
    } else if (cancelTarget.tipo === 'venda_estorno') {
      setCarrinho([]);
      setComandaOrigemId(null);
      setMesaOrigemId(null);
      setDesconto('0');
      setValorRecebido('');
    }
  };

  // Cálculos do Carrinho
  const subtotal = useMemo(() => {
    return carrinho.reduce((acc, item) => acc + item.preco * item.quantidade, 0);
  }, [carrinho]);

  const valorDesconto = useMemo(() => {
    const d = parseFloat(desconto) || 0;
    return Math.min(d, subtotal);
  }, [desconto, subtotal]);

  const totalLiquido = useMemo(() => {
    return Math.max(0, subtotal - valorDesconto);
  }, [subtotal, valorDesconto]);

  const trocoCalculado = useMemo(() => {
    if (formaPagamento !== 'dinheiro') return 0;
    const rec = parseFloat(valorRecebido) || 0;
    return Math.max(0, rec - totalLiquido);
  }, [valorRecebido, totalLiquido, formaPagamento]);

  // 5. Finalizar Venda
  const handleFinalizarVenda = async () => {
    if (carrinho.length === 0) {
      toast.error('O carrinho está vazio. Adicione itens antes de finalizar.');
      return;
    }

    if (formaPagamento === 'dinheiro') {
      const rec = parseFloat(valorRecebido) || 0;
      if (rec > 0 && rec < totalLiquido) {
        toast.error(`Valor recebido (R$ ${rec.toFixed(2)}) é menor que o total (R$ ${totalLiquido.toFixed(2)}).`);
        return;
      }
    }

    try {
      const operadorNome = profile?.username || profile?.email?.split('@')[0] || 'Operador';
      const clienteNome = clientes.find((c) => c.id === clienteId)?.nome || 'Consumidor Final';

      // 1. Gravar na tabela `vendas`
      const tipoVenda = comandaOrigemId ? 'comanda' : 'avulso';
      const refId = comandaOrigemId || crypto.randomUUID();

      const { data: vendaData, error: vendaErr } = await supabase.from('vendas').insert([{
        tipo: tipoVenda,
        referencia_id: refId,
        total: totalLiquido,
        forma_pagamento: formaPagamento,
        operador_id: profile?.id || null,
        observacao: `PDV Venda Ágil - ${carrinho.length} itens. Cliente: ${clienteNome}`,
      }]).select().single();

      if (vendaErr) throw vendaErr;

      // 2. Se houver turno aberto, atualizar acumuladores de pagamento
      if (turnoAtual) {
        const updateTurno: any = {};
        if (formaPagamento === 'dinheiro') {
          updateTurno.total_vendas_dinheiro = (Number(turnoAtual.total_vendas_dinheiro) || 0) + totalLiquido;
        } else if (formaPagamento === 'pix') {
          updateTurno.total_vendas_pix = (Number(turnoAtual.total_vendas_pix) || 0) + totalLiquido;
        } else if (formaPagamento === 'cartao_debito' || formaPagamento === 'cartao_credito') {
          updateTurno.total_vendas_cartao = (Number(turnoAtual.total_vendas_cartao) || 0) + totalLiquido;
        } else {
          updateTurno.total_vendas_outros = (Number(turnoAtual.total_vendas_outros) || 0) + totalLiquido;
        }

        await supabase.from('turnos_caixa').update(updateTurno).eq('id', turnoAtual.id);
      }

      // 3. Registrar lançamento no Fluxo de Caixa (receita)
      await supabase.from('financeiro_lancamentos').insert([{
        tipo: 'receita',
        descricao: `Venda PDV #${(vendaData?.id || '').slice(0, 8)} (${formaPagamento.toUpperCase()})`,
        valor: totalLiquido,
        data_competencia: new Date().toISOString().split('T')[0],
        data_pagamento: new Date().toISOString(),
        pago: true,
        observacao: `Itens: ${carrinho.map((i) => `${i.quantidade}x ${i.nome}`).join(', ')}`,
      }]);

      // 4. Se veio de uma comanda aberta, fechar comanda e liberar mesa
      if (comandaOrigemId) {
        await supabase.from('comandas').update({
          status: 'pago',
          fechado_em: new Date().toISOString(),
        }).eq('id', comandaOrigemId);

        if (mesaOrigemId) {
          await supabase.from('mesas').update({
            status: 'livre',
          }).eq('id', mesaOrigemId);
        }
      }

      // 5. Preparar comprovante finalizado
      const comprovanteObj = {
        id: vendaData?.id || crypto.randomUUID(),
        numeroVenda: (vendaData?.id || '').slice(0, 8).toUpperCase(),
        dataHora: new Date().toLocaleString('pt-BR'),
        itens: [...carrinho],
        subtotal,
        desconto: valorDesconto,
        total: totalLiquido,
        formaPagamento: formaPagamento.replace('_', ' ').toUpperCase(),
        valorRecebido: formaPagamento === 'dinheiro' ? (parseFloat(valorRecebido) || totalLiquido) : undefined,
        troco: formaPagamento === 'dinheiro' ? trocoCalculado : undefined,
        clienteNome,
        operadorNome,
      };

      setVendaFinalizada(comprovanteObj);

      const dadosTermicos: ThermalReceiptData = {
        tipo: 'venda',
        titulo: 'CUPOM DE VENDA NÃO FISCAL',
        codigoIdentificador: comprovanteObj.numeroVenda,
        dataHora: comprovanteObj.dataHora,
        operadorNome: comprovanteObj.operadorNome,
        clienteNome: comprovanteObj.clienteNome !== 'Cliente Balcão' ? comprovanteObj.clienteNome : undefined,
        itens: carrinho.map((i) => ({
          nome: i.nome,
          quantidade: i.quantidade,
          precoUnitario: i.preco,
          subtotal: i.preco * i.quantidade,
        })),
        subtotal,
        desconto: valorDesconto,
        total: totalLiquido,
        formaPagamento: comprovanteObj.formaPagamento,
        valorRecebido: comprovanteObj.valorRecebido,
        troco: comprovanteObj.troco,
      };

      setThermalData(dadosTermicos);

      if ((empresaConfig as any)?.imprimir_automatico) {
        setShowThermalModal(true);
      }

      toast.success('Venda finalizada com sucesso!');

      // Limpar carrinho e formulário
      setCarrinho([]);
      setComandaOrigemId(null);
      setMesaOrigemId(null);
      setDesconto('0');
      setValorRecebido('');
      setClienteId('nenhum');

      // Recarregar dados do turno e catálogo
      await carregarTurno();
      await carregarCatalogo();
    } catch (err: any) {
      console.error('Erro ao finalizar venda:', err);
      toast.error('Erro ao concluir venda: ' + (err.message || 'Erro inesperado'));
    }
  };

  // Filtragem do catálogo
  const catalogoFiltrado = useMemo(() => {
    const q = busca.toLowerCase().trim();

    if (categoriaAtiva === 'comandas') {
      return comandasAbertas.filter((c) => {
        const mesa = mesas.find((m) => m.id === c.mesa_id);
        const ref = `Mesa ${mesa?.numero || ''} ${c.codigo || ''}`.toLowerCase();
        return ref.includes(q);
      });
    }

    if (categoriaAtiva === 'lavajato') {
      return servicos.filter((s) => s.nome.toLowerCase().includes(q));
    }

    return produtos.filter((p) => {
      const matchCat = categoriaAtiva === 'todos' || p.categoria === categoriaAtiva;
      const matchSearch = p.nome.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [produtos, servicos, comandasAbertas, mesas, categoriaAtiva, busca]);

  return (
    <MainLayout>
      <div className="space-y-4">
        {/* ── BARRA SUPERIOR DO PDV COM CONTROLE DE TURNO ── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3.5 rounded-lg border border-border bg-card">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-primary/10 text-primary">
              <ShoppingCart className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-foreground">PDV Unificado & Frente de Caixa</h1>
                {turnoAtual ? (
                  <Badge variant="outline" className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30 text-xs gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Turno Aberto
                  </Badge>
                ) : (
                  <Badge variant="outline" className="bg-amber-500/10 text-amber-400 border-amber-500/30 text-xs gap-1">
                    <Lock className="w-3 h-3" />
                    Caixa Fechado
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {turnoAtual
                  ? `Operador: ${turnoAtual.operador_nome} • Aberto às ${new Date(turnoAtual.data_abertura).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
                  : 'Abra um turno para iniciar as vendas e movimentações'}
              </p>
            </div>
          </div>

          {/* Ações do Turno */}
          <div className="flex flex-wrap items-center gap-2">
            {!turnoAtual ? (
              <Button
                size="sm"
                className="h-8 text-xs font-semibold gap-1.5 bg-primary text-primary-foreground"
                onClick={() => setModalAbrirTurno(true)}
              >
                <Unlock className="w-3.5 h-3.5" />
                Abrir Turno do PDV
              </Button>
            ) : (
              <>
                <div className="hidden lg:flex items-center gap-3 px-3 py-1 rounded bg-muted/40 border border-border text-xs">
                  <div>
                    <span className="text-[10px] uppercase text-muted-foreground block">Fundo Troco</span>
                    <span className="font-mono font-bold text-foreground">R$ {Number(turnoAtual.saldo_inicial).toFixed(2)}</span>
                  </div>
                  <div className="h-6 w-px bg-border" />
                  <div>
                    <span className="text-[10px] uppercase text-muted-foreground block">Vendas Turno</span>
                    <span className="font-mono font-bold text-emerald-400">
                      R$ {(
                        (Number(turnoAtual.total_vendas_dinheiro) || 0) +
                        (Number(turnoAtual.total_vendas_pix) || 0) +
                        (Number(turnoAtual.total_vendas_cartao) || 0) +
                        (Number(turnoAtual.total_vendas_outros) || 0)
                      ).toFixed(2)}
                    </span>
                  </div>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs gap-1"
                  onClick={() => setModalMovimentacao('suprimento')}
                >
                  <ArrowDownRight className="w-3.5 h-3.5 text-emerald-400" />
                  Suprimento
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs gap-1"
                  onClick={() => setModalMovimentacao('sangria')}
                >
                  <ArrowUpRight className="w-3.5 h-3.5 text-amber-400" />
                  Sangria
                </Button>

                <Button
                  variant="secondary"
                  size="sm"
                  className="h-8 text-xs gap-1 font-semibold"
                  onClick={() => {
                    setContagemDinheiro('');
                    setContagemPix('');
                    setContagemCartao('');
                    setModalFecharTurno(true);
                  }}
                >
                  <Lock className="w-3.5 h-3.5 text-destructive" />
                  Fechar Turno
                </Button>
              </>
            )}
          </div>
        </div>

        {/* ── TERMINAL PRINCIPAL: SPLIT CATÁLOGO ÁGIL X CUPOM/CARRINHO ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LADO ESQUERDO: CATÁLOGO DE PRODUTOS, SERVIÇOS E COMANDAS (7 colunas) */}
          <div className="lg:col-span-7 space-y-3">
            {/* Categorias & Busca */}
            <div className="p-3 rounded-lg border border-border bg-card space-y-2.5">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Pesquisar por nome do produto ou serviço..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className="pl-9 h-9 text-xs bg-background"
                />
              </div>

              {/* Pills de Categorias */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                {[
                  { id: 'todos', label: 'Todos' },
                  { id: 'lanche', label: 'Lanches' },
                  { id: 'bebida', label: 'Bebidas' },
                  { id: 'porcao', label: 'Porções' },
                  { id: 'sobremesa', label: 'Sobremesas' },
                  { id: 'lavajato', label: 'Lava-Jato' },
                  { id: 'comandas', label: `Comandas Abertas (${comandasAbertas.length})` },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setCategoriaAtiva(cat.id)}
                    className={cn(
                      'px-3 py-1.5 rounded-md whitespace-nowrap font-medium transition-colors text-xs',
                      categoriaAtiva === cat.id
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Grid de Itens */}
            <div className="min-h-[420px] max-h-[560px] overflow-y-auto pr-1">
              {categoriaAtiva === 'comandas' ? (
                /* Exibição de Comandas Abertas */
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {catalogoFiltrado.length === 0 ? (
                    <div className="col-span-full py-16 text-center text-muted-foreground border border-dashed rounded-lg">
                      <UtensilsCrossed className="w-10 h-10 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">Nenhuma comanda aberta no momento</p>
                    </div>
                  ) : (
                    catalogoFiltrado.map((comanda: any) => {
                      const mesa = mesas.find((m) => m.id === comanda.mesa_id);
                      const totalComanda = (comanda.comanda_itens || []).reduce(
                        (acc: number, i: any) => acc + Number(i.subtotal || i.preco_unitario * i.quantidade || 0),
                        0
                      );

                      return (
                        <Card key={comanda.id} className="border-border hover:border-primary/50 transition-colors">
                          <CardContent className="p-3.5 space-y-2">
                            <div className="flex items-start justify-between">
                              <div>
                                <span className="font-bold text-sm text-foreground">
                                  {mesa ? `Mesa ${mesa.numero}` : `Comanda #${comanda.codigo || comanda.id.slice(0, 4)}`}
                                </span>
                                <p className="text-xs text-muted-foreground">
                                  {comanda.comanda_itens?.length || 0} itens lançados
                                </p>
                              </div>
                              <span className="font-mono font-bold text-emerald-400 text-sm">
                                R$ {totalComanda.toFixed(2)}
                              </span>
                            </div>
                            <Button
                              size="sm"
                              className="w-full h-7 text-xs font-semibold gap-1"
                              onClick={() => puxarComandaParaPDV(comanda)}
                            >
                              <ShoppingCart className="w-3 h-3" />
                              Puxar para PDV
                            </Button>
                          </CardContent>
                        </Card>
                      );
                    })
                  )}
                </div>
              ) : (
                /* Exibição de Produtos e Serviços */
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {catalogoFiltrado.length === 0 ? (
                    <div className="col-span-full py-16 text-center text-muted-foreground border border-dashed rounded-lg">
                      <Search className="w-10 h-10 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">Nenhum item encontrado no catálogo</p>
                    </div>
                  ) : (
                    catalogoFiltrado.map((item: any) => {
                      const isServico = categoriaAtiva === 'lavajato';
                      const preco = isServico ? item.preco : item.preco_venda;

                      return (
                        <div
                          key={item.id}
                          onClick={() => adicionarAoCarrinho(item, isServico ? 'servico' : 'produto')}
                          className="p-3 rounded-lg border border-border bg-card hover:border-primary/50 hover:bg-muted/20 cursor-pointer transition-all flex flex-col justify-between group active:scale-[0.98]"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <Badge variant="outline" className="text-[9px] px-1.5 py-0 uppercase text-muted-foreground">
                                {isServico ? 'Lava-Jato' : item.categoria}
                              </Badge>
                              {isServico ? (
                                <Car className="w-3.5 h-3.5 text-lavajato" />
                              ) : (
                                <UtensilsCrossed className="w-3.5 h-3.5 text-muted-foreground" />
                              )}
                            </div>
                            <p className="text-xs font-semibold text-foreground line-clamp-2 leading-tight">
                              {item.nome}
                            </p>
                          </div>
                          <div className="mt-2.5 flex items-center justify-between pt-1 border-t border-border/50">
                            <span className="font-mono font-bold text-sm text-primary">
                              R$ {Number(preco).toFixed(2)}
                            </span>
                            <span className="text-[10px] text-muted-foreground group-hover:text-primary transition-colors flex items-center gap-0.5">
                              <Plus className="w-3 h-3" /> Add
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>

          {/* LADO DIREITO: CUPOM DE VENDA / CARRINHO (5 colunas) */}
          <div className="lg:col-span-5 space-y-3">
            <Card className="border-border shadow-sm flex flex-col h-full">
              <CardHeader className="p-3.5 border-b border-border flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-primary" />
                    Cupom de Venda
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {carrinho.length} {carrinho.length === 1 ? 'item' : 'itens'} no carrinho
                  </CardDescription>
                </div>
                {carrinho.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-destructive hover:bg-destructive/10 gap-1"
                    onClick={solicitarCancelamentoVenda}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Limpar
                  </Button>
                )}
              </CardHeader>

              <CardContent className="p-3.5 flex-1 flex flex-col justify-between space-y-4">
                {/* Lista de Itens do Carrinho */}
                <div className="flex-1 min-h-[160px] max-h-[260px] overflow-y-auto space-y-2 pr-1">
                  {carrinho.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center py-12 text-muted-foreground">
                      <ShoppingCart className="w-10 h-10 opacity-20 mb-2" />
                      <p className="text-xs font-medium">Carrinho vazio</p>
                      <p className="text-[11px] text-muted-foreground">Clique nos itens do catálogo ao lado para adicionar</p>
                    </div>
                  ) : (
                    carrinho.map((item, idx) => (
                      <div
                        key={`${item.id}-${idx}`}
                        className="p-2.5 rounded-md border border-border bg-background flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-foreground truncate">{item.nome}</p>
                          <p className="text-[11px] text-muted-foreground font-mono">
                            {item.quantidade}x R$ {item.preco.toFixed(2)}
                          </p>
                        </div>

                        {/* Controles de Quantidade */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-6 w-6 text-xs"
                            onClick={() => alterarQuantidade(idx, -1)}
                          >
                            <Minus className="w-3 h-3" />
                          </Button>
                          <span className="w-6 text-center font-mono font-bold text-foreground">
                            {item.quantidade}
                          </span>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-6 w-6 text-xs"
                            onClick={() => alterarQuantidade(idx, 1)}
                          >
                            <Plus className="w-3 h-3" />
                          </Button>
                          <span className="w-16 text-right font-mono font-bold text-foreground">
                            R$ {(item.preco * item.quantidade).toFixed(2)}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-destructive hover:bg-destructive/10 ml-1"
                            onClick={() => solicitarCancelamentoItem(item)}
                          >
                            <X className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Parâmetros da Venda (Cliente, Forma de Pagamento, Desconto) */}
                <div className="border-t border-border pt-3 space-y-3">
                  {/* Cliente e Desconto */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[11px] text-muted-foreground font-normal">Cliente (Opcional)</Label>
                      <Select value={clienteId} onValueChange={setClienteId}>
                        <SelectTrigger className="h-8 text-xs bg-background">
                          <SelectValue placeholder="Consumidor" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="nenhum" className="text-xs">Consumidor Final</SelectItem>
                          {clientes.map((c) => (
                            <SelectItem key={c.id} value={c.id} className="text-xs">
                              {c.nome}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[11px] text-muted-foreground font-normal">Desconto (R$)</Label>
                      <Input
                        type="number"
                        placeholder="0.00"
                        value={desconto}
                        onChange={(e) => setDesconto(e.target.value)}
                        className="h-8 text-xs font-mono bg-background"
                      />
                    </div>
                  </div>

                  {/* Forma de Pagamento */}
                  <div className="space-y-1.5">
                    <Label className="text-[11px] text-muted-foreground font-normal">Forma de Pagamento</Label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: 'dinheiro', label: 'Dinheiro', icon: DollarSign },
                        { id: 'pix', label: 'PIX', icon: QrCode },
                        { id: 'cartao_debito', label: 'Débito', icon: CreditCard },
                        { id: 'cartao_credito', label: 'Crédito', icon: CreditCard },
                        { id: 'fiado', label: 'Crediário', icon: Receipt },
                        { id: 'outro', label: 'Outro', icon: Layers },
                      ].map((fp) => {
                        const Icon = fp.icon;
                        const isSelected = formaPagamento === fp.id;
                        return (
                          <button
                            key={fp.id}
                            type="button"
                            onClick={() => setFormaPagamento(fp.id as PagamentoForma)}
                            className={cn(
                              'py-1.5 px-2 rounded-md border text-xs flex items-center justify-center gap-1.5 transition-all',
                              isSelected
                                ? 'bg-primary text-primary-foreground border-primary font-semibold shadow-sm'
                                : 'bg-background hover:bg-muted/50 border-border text-foreground'
                            )}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{fp.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Campo de Dinheiro Recebido & Troco */}
                  {formaPagamento === 'dinheiro' && (
                    <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-muted/30 border border-border">
                      <div className="space-y-1">
                        <Label className="text-[11px] text-muted-foreground">Valor Recebido (R$)</Label>
                        <Input
                          type="number"
                          placeholder={totalLiquido.toFixed(2)}
                          value={valorRecebido}
                          onChange={(e) => setValorRecebido(e.target.value)}
                          className="h-8 text-xs font-mono font-bold bg-background"
                        />
                      </div>
                      <div className="flex flex-col justify-end text-right">
                        <span className="text-[10px] uppercase text-muted-foreground">Troco a Devolver</span>
                        <span className="font-mono text-base font-bold text-emerald-400">
                          R$ {trocoCalculado.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Totalizador Geral */}
                  <div className="p-3 rounded-lg bg-card border border-border space-y-1">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Subtotal:</span>
                      <span className="font-mono">R$ {subtotal.toFixed(2)}</span>
                    </div>
                    {valorDesconto > 0 && (
                      <div className="flex justify-between text-xs text-destructive">
                        <span>Desconto:</span>
                        <span className="font-mono">- R$ {valorDesconto.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-baseline pt-1 border-t border-border">
                      <span className="text-sm font-bold text-foreground">TOTAL A PAGAR:</span>
                      <span className="font-mono text-xl font-extrabold text-primary">
                        R$ {totalLiquido.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Botão de Finalizar Venda */}
                  <Button
                    size="lg"
                    className="w-full h-11 text-sm font-bold gap-2 bg-emerald-600 hover:bg-emerald-700 text-white shadow-md active:scale-[0.99]"
                    disabled={carrinho.length === 0}
                    onClick={handleFinalizarVenda}
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    FINALIZAR VENDA (R$ {totalLiquido.toFixed(2)})
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* ── MODAL: ABRIR TURNO DE CAIXA ── */}
      <Dialog open={modalAbrirTurno} onOpenChange={setModalAbrirTurno}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Unlock className="w-5 h-5 text-primary" />
              Abertura de Turno do PDV
            </DialogTitle>
            <DialogDescription className="text-xs">
              Informe o fundo de troco para iniciar as operações do caixa
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Operador Responsável</Label>
              <Input
                value={profile?.username || profile?.email?.split('@')[0] || 'Operador'}
                disabled
                className="h-9 text-xs bg-muted"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Fundo de Troco Inicial (R$) *</Label>
              <Input
                type="number"
                step="0.01"
                value={fundoTroco}
                onChange={(e) => setFundoTroco(e.target.value)}
                placeholder="100.00"
                className="h-9 text-xs font-mono font-bold"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Observações (Opcional)</Label>
              <Input
                value={obsTurno}
                onChange={(e) => setObsTurno(e.target.value)}
                placeholder="Ex: Turno da manhã, notas de troco conferidas"
                className="h-9 text-xs"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setModalAbrirTurno(false)}>
              Cancelar
            </Button>
            <Button size="sm" onClick={handleAbrirTurno} className="gap-1.5 font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              Confirmar Abertura
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── MODAL: MOVIMENTAÇÃO (SUPRIMENTO / SANGRIA) ── */}
      <Dialog open={!!modalMovimentacao} onOpenChange={(v) => !v && setModalMovimentacao(null)}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              {modalMovimentacao === 'suprimento' ? (
                <>
                  <ArrowDownRight className="w-5 h-5 text-emerald-400" />
                  Suprimento de Caixa (Entrada Extra)
                </>
              ) : (
                <>
                  <ArrowUpRight className="w-5 h-5 text-amber-400" />
                  Sangria de Caixa (Retirada de Dinheiro)
                </>
              )}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {modalMovimentacao === 'suprimento'
                ? 'Lançamento de troco ou reforço de caixa'
                : 'Retirada de valores para cofre ou pagamento avulso'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Valor da Movimentação (R$) *</Label>
              <Input
                type="number"
                step="0.01"
                placeholder="0.00"
                value={valorMovimentacao}
                onChange={(e) => setValorMovimentacao(e.target.value)}
                className="h-9 text-xs font-mono font-bold"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Motivo / Justificativa *</Label>
              <Input
                placeholder={modalMovimentacao === 'suprimento' ? 'Ex: Reforço de troco moedas' : 'Ex: Recolhimento para cofre / malote'}
                value={motivoMovimentacao}
                onChange={(e) => setMotivoMovimentacao(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setModalMovimentacao(null)}>
              Cancelar
            </Button>
            <Button size="sm" onClick={handleMovimentacaoTurno} className="font-semibold">
              Confirmar Lançamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── MODAL: FECHAR TURNO DE CAIXA COM CONFERÊNCIA ── */}
      <Dialog open={modalFecharTurno} onOpenChange={setModalFecharTurno}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Lock className="w-5 h-5 text-destructive" />
              Fechamento de Turno do Caixa
            </DialogTitle>
            <DialogDescription className="text-xs">
              Realize a contagem dos valores físicos para apuração de diferenças
            </DialogDescription>
          </DialogHeader>

          {turnoAtual && (
            <div className="space-y-4 py-2">
              {/* Resumo do Sistema (Apurado) */}
              <div className="p-3 rounded-lg bg-muted/40 border border-border text-xs space-y-1.5">
                <p className="font-bold text-foreground">Movimentação Apurada pelo Sistema:</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-muted-foreground">
                  <div>
                    <span>Fundo Inicial:</span>
                    <p className="font-mono font-semibold text-foreground">R$ {Number(turnoAtual.saldo_inicial).toFixed(2)}</p>
                  </div>
                  <div>
                    <span>Vendas Dinheiro:</span>
                    <p className="font-mono font-semibold text-foreground">R$ {Number(turnoAtual.total_vendas_dinheiro).toFixed(2)}</p>
                  </div>
                  <div>
                    <span>Vendas PIX:</span>
                    <p className="font-mono font-semibold text-foreground">R$ {Number(turnoAtual.total_vendas_pix).toFixed(2)}</p>
                  </div>
                  <div>
                    <span>Vendas Cartão:</span>
                    <p className="font-mono font-semibold text-foreground">R$ {Number(turnoAtual.total_vendas_cartao).toFixed(2)}</p>
                  </div>
                  <div>
                    <span>Suprimentos (+):</span>
                    <p className="font-mono font-semibold text-emerald-400">R$ {Number(turnoAtual.total_suprimentos).toFixed(2)}</p>
                  </div>
                  <div>
                    <span>Sangrias (-):</span>
                    <p className="font-mono font-semibold text-destructive">R$ {Number(turnoAtual.total_sangrias).toFixed(2)}</p>
                  </div>
                </div>
              </div>

              {/* Campos de Contagem Física */}
              <div className="space-y-2.5">
                <Label className="text-xs font-bold text-foreground">Valores Contados pelo Operador:</Label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">Dinheiro em Gaveta (R$)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={contagemDinheiro}
                      onChange={(e) => setContagemDinheiro(e.target.value)}
                      className="h-9 text-xs font-mono font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">Comprovantes PIX (R$)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={contagemPix}
                      onChange={(e) => setContagemPix(e.target.value)}
                      className="h-9 text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">Comprovantes Cartão (R$)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={contagemCartao}
                      onChange={(e) => setContagemCartao(e.target.value)}
                      className="h-9 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setModalFecharTurno(false)}>
              Voltar
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleConcluirFechamentoTurno}
              className="gap-1.5 font-semibold"
            >
              <CheckCircle2 className="w-4 h-4" />
              Finalizar e Fechar Turno
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── MODAL: RECIBO DE FECHAMENTO DE TURNO ── */}
      <Dialog open={!!resumoFechamento} onOpenChange={(v) => !v && setResumoFechamento(null)}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold flex items-center gap-2">
              <Receipt className="w-5 h-5 text-primary" />
              Comprovante de Fechamento de Caixa
            </DialogTitle>
          </DialogHeader>
          {resumoFechamento && (
            <div className="space-y-3 py-2 text-xs font-mono border p-3 rounded-lg bg-muted/20">
              <div className="text-center pb-2 border-b border-dashed border-border">
                <p className="font-bold text-sm">SISTEMA PDV LANCHONETE & LAVA-JATO</p>
                <p className="text-[10px] text-muted-foreground">RELATÓRIO DE FECHAMENTO DE TURNO</p>
              </div>

              <div className="space-y-1">
                <p>Operador: <strong className="text-foreground">{resumoFechamento.operador_nome}</strong></p>
                <p>Abertura: {new Date(resumoFechamento.data_abertura).toLocaleString('pt-BR')}</p>
                <p>Fechamento: {new Date(resumoFechamento.data_fechamento || '').toLocaleString('pt-BR')}</p>
              </div>

              <div className="border-t border-dashed border-border pt-2 space-y-1">
                <div className="flex justify-between">
                  <span>Fundo Inicial:</span>
                  <span>R$ {Number(resumoFechamento.saldo_inicial).toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Total Dinheiro:</span>
                  <span>R$ {Number(resumoFechamento.total_vendas_dinheiro).toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Total PIX:</span>
                  <span>R$ {Number(resumoFechamento.total_vendas_pix).toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Total Cartão:</span>
                  <span>R$ {Number(resumoFechamento.total_vendas_cartao).toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Total Suprimentos:</span>
                  <span>R$ {Number(resumoFechamento.total_suprimentos).toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Total Sangrias:</span>
                  <span>- R$ {Number(resumoFechamento.total_sangrias).toFixed(2)}</span>
                </div>
              </div>

              <div className="border-t border-dashed border-border pt-2 space-y-1 font-bold">
                <div className="flex justify-between text-foreground">
                  <span>Saldo Apurado Sistema:</span>
                  <span>R$ {Number(resumoFechamento.saldo_apurado).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-foreground">
                  <span>Total Informado Operador:</span>
                  <span>R$ {Number(resumoFechamento.saldo_informado).toFixed(2)}</span>
                </div>
                <div className={cn('flex justify-between', Number(resumoFechamento.diferenca) < 0 ? 'text-destructive' : 'text-emerald-400')}>
                  <span>Diferença (Sobra/Falta):</span>
                  <span>R$ {Number(resumoFechamento.diferenca).toFixed(2)}</span>
                </div>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (resumoFechamento) {
                  setThermalData({
                    tipo: 'fechamento_turno',
                    titulo: 'FECHAMENTO DE TURNO / CAIXA',
                    dataHora: new Date().toLocaleString('pt-BR'),
                    operadorNome: resumoFechamento.operador_nome,
                    total: Number(resumoFechamento.saldo_apurado),
                    dadosTurno: {
                      saldoInicial: Number(resumoFechamento.saldo_inicial),
                      totalVendasDinheiro: Number(resumoFechamento.total_vendas_dinheiro),
                      totalVendasPix: Number(resumoFechamento.total_vendas_pix),
                      totalVendasCartao: Number(resumoFechamento.total_vendas_cartao),
                      totalVendasOutros: 0,
                      totalSuprimentos: Number(resumoFechamento.total_suprimentos),
                      totalSangrias: Number(resumoFechamento.total_sangrias),
                      saldoApurado: Number(resumoFechamento.saldo_apurado),
                      saldoInformado: Number(resumoFechamento.saldo_informado),
                      diferenca: Number(resumoFechamento.diferenca),
                    },
                  });
                  setShowThermalModal(true);
                }
              }}
              className="gap-1.5 text-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir Térmico (80mm/58mm)
            </Button>
            <Button size="sm" onClick={() => setResumoFechamento(null)}>
              Concluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── MODAL: CUPOM DE VENDA FINALIZADA (RECIBO NÃO FISCAL) ── */}
      <Dialog open={!!vendaFinalizada} onOpenChange={(v) => !v && setVendaFinalizada(null)}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold flex items-center gap-2">
              <Receipt className="w-4 h-4 text-emerald-400" />
              Venda Concluída com Sucesso!
            </DialogTitle>
          </DialogHeader>

          {vendaFinalizada && (
            <div className="space-y-3 py-2 text-xs font-mono border p-3 rounded-lg bg-muted/20">
              <div className="text-center pb-2 border-b border-dashed border-border">
                <p className="font-bold text-sm">LANCHONETE & LAVA-JATO</p>
                <p className="text-[10px] text-muted-foreground">CUPOM DE VENDA NÃO FISCAL</p>
                <p className="text-[10px] text-muted-foreground">VENDA #{vendaFinalizada.numeroVenda}</p>
                <p className="text-[10px] text-muted-foreground">{vendaFinalizada.dataHora}</p>
              </div>

              <div className="space-y-1">
                <p>Cliente: {vendaFinalizada.clienteNome}</p>
                <p>Operador: {vendaFinalizada.operadorNome}</p>
              </div>

              {/* Itens */}
              <div className="border-t border-dashed border-border pt-2 space-y-1">
                {vendaFinalizada.itens.map((it, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span className="truncate max-w-[160px]">{it.quantidade}x {it.nome}</span>
                    <span>R$ {(it.preco * it.quantidade).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              {/* Totais */}
              <div className="border-t border-dashed border-border pt-2 space-y-1 font-bold">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>R$ {vendaFinalizada.subtotal.toFixed(2)}</span>
                </div>
                {vendaFinalizada.desconto > 0 && (
                  <div className="flex justify-between text-destructive">
                    <span>Desconto:</span>
                    <span>- R$ {vendaFinalizada.desconto.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base text-primary pt-1 border-t border-border">
                  <span>TOTAL:</span>
                  <span>R$ {vendaFinalizada.total.toFixed(2)}</span>
                </div>
              </div>

              <div className="border-t border-dashed border-border pt-2 space-y-1">
                <div className="flex justify-between">
                  <span>Pagamento:</span>
                  <span>{vendaFinalizada.formaPagamento}</span>
                </div>
                {vendaFinalizada.valorRecebido !== undefined && (
                  <div className="flex justify-between">
                    <span>Recebido:</span>
                    <span>R$ {vendaFinalizada.valorRecebido.toFixed(2)}</span>
                  </div>
                )}
                {vendaFinalizada.troco !== undefined && vendaFinalizada.troco > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Troco:</span>
                    <span>R$ {vendaFinalizada.troco.toFixed(2)}</span>
                  </div>
                )}
              </div>

              <p className="text-[10px] text-center text-muted-foreground pt-2 border-t border-dashed border-border">
                Obrigado pela preferência! Volte sempre.
              </p>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (vendaFinalizada) {
                  setThermalData({
                    tipo: 'venda',
                    titulo: 'CUPOM DE VENDA NÃO FISCAL',
                    codigoIdentificador: vendaFinalizada.numeroVenda,
                    dataHora: vendaFinalizada.dataHora,
                    operadorNome: vendaFinalizada.operadorNome,
                    clienteNome: vendaFinalizada.clienteNome !== 'Cliente Balcão' ? vendaFinalizada.clienteNome : undefined,
                    itens: vendaFinalizada.itens.map((i) => ({
                      nome: i.nome,
                      quantidade: i.quantidade,
                      precoUnitario: i.preco,
                      subtotal: i.preco * i.quantidade,
                    })),
                    subtotal: vendaFinalizada.subtotal,
                    desconto: vendaFinalizada.desconto,
                    total: vendaFinalizada.total,
                    formaPagamento: vendaFinalizada.formaPagamento,
                    valorRecebido: vendaFinalizada.valorRecebido,
                    troco: vendaFinalizada.troco,
                  });
                  setShowThermalModal(true);
                }
              }}
              className="gap-1.5 text-xs font-semibold text-primary border-primary/40"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir Térmico (80mm / 58mm)
            </Button>
            <Button size="sm" onClick={() => setVendaFinalizada(null)} className="text-xs">
              Nova Venda
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── MODAL DE RECIBO TÉRMICO (80MM & 58MM) ── */}
      <ThermalReceiptModal
        open={showThermalModal}
        onOpenChange={setShowThermalModal}
        data={thermalData}
        empresaConfig={empresaConfig}
      />

      {/* ── DIALOG DE AUTORIZAÇÃO POR SENHA DE ADMINISTRADOR (SUPERVISOR OVERRIDE) ── */}
      {cancelTarget && (
        <AdminPasswordDialog
          open={cancelModalOpen}
          onOpenChange={setCancelModalOpen}
          tipo={cancelTarget.tipo}
          titulo="Autorização de Cancelamento no PDV"
          descricaoItem={cancelTarget.descricao}
          valorItem={cancelTarget.valor}
          onSuccess={confirmarCancelamentoAposSenha}
        />
      )}
    </MainLayout>
  );
};

export default PDVPage;
