import React, { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/db/supabase';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { AdminPasswordDialog } from '@/components/auth/AdminPasswordDialog';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import type { Mesa, Comanda, Produto, ComandaItem, Cliente, EmpresaConfig } from '@/types/types';
import { ThermalReceiptModal, ThermalReceiptData } from '@/components/pdv/ThermalReceiptModal';
import {
  Plus, Trash2, Send, CheckCircle, X,
  ShoppingCart, ChefHat, Users, Receipt, Printer, CreditCard, ShieldAlert,
} from 'lucide-react';
import ClienteInlineCadastro from '@/components/ClienteInlineCadastro';
import { usePushNotifications } from '@/hooks/usePushNotifications';

const MesaStatusLabels: Record<string, { label: string; className: string }> = {
  livre: { label: 'Livre', className: 'bg-success text-success-foreground' },
  ocupada: { label: 'Ocupada', className: 'bg-destructive text-destructive-foreground' },
  reservada: { label: 'Reservada', className: 'bg-warning text-warning-foreground' },
};

const PedidoStatusLabels: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  aberto: { label: 'Aberta', variant: 'outline' },
  enviado_cozinha: { label: 'Na Cozinha', variant: 'secondary' },
  em_preparo: { label: 'Preparando', variant: 'default' },
  pronto: { label: 'Pronto', variant: 'secondary' },
  pago: { label: 'Pago', variant: 'secondary' },
  cancelado: { label: 'Cancelado', variant: 'destructive' },
};

const MesasPage: React.FC = () => {
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [comandaAtiva, setComandaAtiva] = useState<Comanda | null>(null);
  const [itensComanda, setItensComanda] = useState<ComandaItem[]>([]);
  const [mesaSelecionada, setMesaSelecionada] = useState<Mesa | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogAbrirMesa, setDialogAbrirMesa] = useState(false);
  // estado para diálogo de crediário
  const [dialogCredAberto, setDialogCredAberto] = useState(false);
  const [clienteCredId, setClienteCredId] = useState('');
  const [clienteCredNome, setClienteCredNome] = useState('');
  const [numParcelasCredMesa, setNumParcelasCredMesa] = useState('1');
  const [observacao, setObservacao] = useState('');
  const [selectedProduto, setSelectedProduto] = useState('');
  const [quantidade, setQuantidade] = useState('1');
  const [obsItem, setObsItem] = useState('');
  const [loading, setLoading] = useState(false);
  const { notify, requestPermission } = usePushNotifications();

  // Estados para cancelamento com senha de administrador
  const [cancelDialogTarget, setCancelDialogTarget] = useState<{
    tipo: 'produto_comanda' | 'mesa';
    descricao: string;
    valor: number;
    itemId?: string;
  } | null>(null);

  const [empresaConfig, setEmpresaConfig] = useState<EmpresaConfig | null>(null);
  const [thermalData, setThermalData] = useState<ThermalReceiptData | null>(null);
  const [showThermalModal, setShowThermalModal] = useState(false);

  useEffect(() => {
    loadData();
    supabase.from('empresa_config').select('*').maybeSingle().then(({ data }) => {
      if (data) setEmpresaConfig(data as EmpresaConfig);
    });
    const channel = supabase.channel('mesas-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mesas' }, loadMesas)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comandas' }, () => {
        if (mesaSelecionada) loadComanda(mesaSelecionada.id);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const loadClientes = useCallback(async () => {
    const { data } = await supabase.from('clientes').select('*').order('nome');
    setClientes(Array.isArray(data) ? data as Cliente[] : []);
  }, []);

  const loadData = async () => {
    await Promise.all([loadMesas(), loadProdutos(), loadClientes()]);
  };

  const loadMesas = async () => {
    const { data } = await supabase.from('mesas').select('*').order('numero');
    setMesas(Array.isArray(data) ? data : []);
  };

  const loadProdutos = async () => {
    const { data } = await supabase.from('produtos').select('*').eq('ativo', true).order('categoria').order('nome');
    setProdutos(Array.isArray(data) ? data : []);
  };

  const loadComanda = async (mesaId: string) => {
    const { data } = await supabase
      .from('comandas')
      .select('*')
      .eq('mesa_id', mesaId)
      .in('status', ['aberto', 'enviado_cozinha', 'em_preparo', 'pronto'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    setComandaAtiva(data);

    if (data) {
      const { data: itens } = await supabase
        .from('comanda_itens')
        .select('*, produto:produtos(*)')
        .eq('comanda_id', data.id)
        .order('created_at');
      setItensComanda(Array.isArray(itens) ? itens : []);
    } else {
      setItensComanda([]);
    }
  };

  const handleMesaClick = async (mesa: Mesa) => {
    setMesaSelecionada(mesa);
    if (mesa.status === 'ocupada') {
      await loadComanda(mesa.id);
      setDialogOpen(true);
    } else if (mesa.status === 'livre') {
      setDialogAbrirMesa(true);
    }
  };

  const abrirMesa = async () => {
    if (!mesaSelecionada) return;
    setLoading(true);
    try {
      const { data: comanda, error: errComanda } = await supabase
        .from('comandas')
        .insert({ mesa_id: mesaSelecionada.id, observacao: observacao || null })
        .select()
        .single();
      if (errComanda) throw errComanda;

      await supabase.from('mesas').update({ status: 'ocupada' }).eq('id', mesaSelecionada.id);

      setComandaAtiva(comanda);
      setItensComanda([]);
      setObservacao('');
      setDialogAbrirMesa(false);
      setDialogOpen(true);
      await loadMesas();
      toast.success(`Mesa ${mesaSelecionada.numero} aberta!`);
    } catch (err: any) {
      toast.error('Erro ao abrir mesa: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const adicionarItem = async () => {
    if (!comandaAtiva || !selectedProduto) return;
    const produto = produtos.find(p => p.id === selectedProduto);
    if (!produto) return;
    setLoading(true);
    try {
      const qty = parseInt(quantidade) || 1;
      // subtotal é coluna gerada pelo banco (quantidade * preco_unitario) — não incluir no INSERT
      await supabase.from('comanda_itens').insert({
        comanda_id: comandaAtiva.id,
        produto_id: selectedProduto,
        quantidade: qty,
        preco_unitario: produto.preco_venda,
        observacao: obsItem || null,
        status: 'enviado_cozinha',
      });

      // Atualizar total da comanda
      const newTotal = itensComanda.reduce((s, i) => s + i.subtotal, 0) + produto.preco_venda * qty;
      await supabase.from('comandas').update({ total: newTotal, status: 'enviado_cozinha' }).eq('id', comandaAtiva.id);

      setSelectedProduto('');
      setQuantidade('1');
      setObsItem('');
      await loadComanda(mesaSelecionada!.id);
      toast.success('Item adicionado!');
    } catch (err: any) {
      toast.error('Erro ao adicionar item: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const solicitarRemoverItem = (item: ComandaItem) => {
    setCancelDialogTarget({
      tipo: 'produto_comanda',
      descricao: `${item.quantidade}x ${item.produto?.nome ?? 'Item de Comanda'} (Mesa ${mesaSelecionada?.numero})`,
      valor: item.subtotal,
      itemId: item.id,
    });
  };

  const solicitarCancelarMesa = () => {
    if (!comandaAtiva || !mesaSelecionada) return;
    setCancelDialogTarget({
      tipo: 'mesa',
      descricao: `Cancelamento de Mesa ${mesaSelecionada.numero} — Comanda #${comandaAtiva.numero} (${itensComanda.length} itens)`,
      valor: total,
    });
  };

  const executarCancelamentoAutorizado = async () => {
    if (!cancelDialogTarget || !mesaSelecionada) return;

    if (cancelDialogTarget.tipo === 'produto_comanda' && cancelDialogTarget.itemId) {
      await supabase.from('comanda_itens').delete().eq('id', cancelDialogTarget.itemId);
      await loadComanda(mesaSelecionada.id);
      toast.success('Item cancelado com autorização.');
    } else if (cancelDialogTarget.tipo === 'mesa' && comandaAtiva) {
      await supabase.from('comandas').update({ status: 'cancelado' }).eq('id', comandaAtiva.id);
      await supabase.from('mesas').update({ status: 'livre' }).eq('id', mesaSelecionada.id);
      toast.success(`Mesa ${mesaSelecionada.numero} cancelada e liberada.`);
      setDialogOpen(false);
      setComandaAtiva(null);
      setItensComanda([]);
      await loadMesas();
    }
    setCancelDialogTarget(null);
  };

  const enviarCozinha = async () => {
    if (!comandaAtiva) return;
    await supabase.from('comandas').update({ status: 'enviado_cozinha' }).eq('id', comandaAtiva.id);
    await supabase.from('comanda_itens').update({ status: 'enviado_cozinha' }).eq('comanda_id', comandaAtiva.id).eq('status', 'aberto');
    await loadComanda(mesaSelecionada!.id);
    toast.success('Pedido enviado para a cozinha!');
  };

  const fecharComanda = async (formaPagamento: string) => {
    if (!comandaAtiva || !mesaSelecionada) return;
    if (formaPagamento === 'fiado') {
      if (!clienteCredId) { toast.error('Selecione um cliente cadastrado para fiado'); return; }
    }
    setLoading(true);
    try {
      await supabase.from('comandas').update({
        status: 'pago',
        forma_pagamento: formaPagamento,
        pago_em: new Date().toISOString(),
      }).eq('id', comandaAtiva.id);

      await supabase.from('mesas').update({ status: 'livre' }).eq('id', mesaSelecionada.id);

      const { error: vendaErrMesa } = await supabase.from('vendas').insert({
        tipo: 'comanda',
        referencia_id: comandaAtiva.id,
        total: comandaAtiva.total,
        forma_pagamento: formaPagamento,
      });
      if (vendaErrMesa) throw new Error(vendaErrMesa.message);

      for (const item of itensComanda) {
        if (item.produto_id) {
          await supabase.rpc('decrementar_estoque', {
            p_id: item.produto_id,
            qtd: item.quantidade,
          });
        }
      }

      // Crediário automático quando forma = fiado
      if (formaPagamento === 'fiado') {
        const cliente = clientes.find(c => c.id === clienteCredId);
        const nParcelas = parseInt(numParcelasCredMesa) || 1;
        const { data: credData } = await supabase
          .from('crediario')
          .insert({
            cliente_id: clienteCredId || null,
            cliente_nome: clienteCredNome || cliente?.nome || 'Cliente sem cadastro',
            descricao: `Comanda Mesa ${mesaSelecionada.numero} — #${comandaAtiva.numero}`,
            valor_total: comandaAtiva.total,
            num_parcelas: nParcelas,
            data_venda: new Date().toISOString().split('T')[0],
          })
          .select()
          .maybeSingle();

        if (credData) {
          const valorParcela = parseFloat((comandaAtiva.total / nParcelas).toFixed(2));
          const parcelas = Array.from({ length: nParcelas }, (_, i) => {
            const venc = new Date();
            venc.setMonth(venc.getMonth() + i + 1);
            return {
              crediario_id: credData.id,
              numero: i + 1,
              valor: i === nParcelas - 1
                ? parseFloat((comandaAtiva.total - valorParcela * (nParcelas - 1)).toFixed(2))
                : valorParcela,
              vencimento: venc.toISOString().split('T')[0],
              status: 'pendente',
            };
          });
          await supabase.from('crediario_parcelas').insert(parcelas);
          toast.success(`Crediário criado: ${nParcelas}x R$ ${valorParcela.toFixed(2)}`);
        }
        // Reset crediário state
        setClienteCredId('');
        setClienteCredNome('');
        setNumParcelasCredMesa('1');
        setDialogCredAberto(false);
      }

      // Programa de fidelidade: adicionar pontos ao cliente
      if (comandaAtiva.cliente_id) {
        const { data: cfg } = await supabase.from('empresa_config').select('pontos_por_real').maybeSingle();
        const ptsPorReal = (cfg?.pontos_por_real as number) ?? 1;
        const pts = Math.floor(comandaAtiva.total * ptsPorReal);
        if (pts > 0) {
          await supabase.rpc('adicionar_pontos_cliente', {
            p_cliente_id: comandaAtiva.cliente_id,
            p_pontos: pts,
          });
        }
      }

      toast.success(`Comanda fechada! Total: R$ ${comandaAtiva.total.toFixed(2)}`);
      // Notificação push para o caixa
      await requestPermission();
      notify(`💰 Pagamento recebido — Mesa ${mesaSelecionada.numero}`, {
        body: `${formaPagamento === 'fiado' ? '📋 Fiado' : formaPagamento.toUpperCase()} · R$ ${comandaAtiva.total.toFixed(2)}`,
        tag: `pagamento-${comandaAtiva.id}`,
        data: { url: '/caixa' },
      });
      setDialogOpen(false);
      setComandaAtiva(null);
      setItensComanda([]);
      await loadMesas();
    } catch (err: any) {
      toast.error('Erro ao fechar comanda: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const total = itensComanda.reduce((s, i) => s + i.subtotal, 0);

  /** Impressão térmica 80mm e 58mm */
  const imprimirComanda = () => {
    if (!comandaAtiva || !mesaSelecionada) return;
    const dados: ThermalReceiptData = {
      tipo: 'comanda',
      titulo: `CONFERÊNCIA DE MESA #${mesaSelecionada.numero}`,
      codigoIdentificador: `COM-${comandaAtiva.numero}`,
      mesaOuPlaca: `Mesa ${mesaSelecionada.numero}`,
      itens: itensComanda.map((item) => ({
        nome: (item as any).produto?.nome ?? 'Item',
        quantidade: item.quantidade,
        precoUnitario: item.preco_unitario,
        subtotal: item.subtotal,
        observacao: item.observacao || undefined,
      })),
      subtotal: total,
      total: total,
      observacoes: comandaAtiva.observacao || undefined,
    };
    setThermalData(dados);
    setShowThermalModal(true);
  };

  return (
    <MainLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-balance">Mesas</h2>
            <p className="text-sm text-muted-foreground">Clique para gerenciar a comanda</p>
          </div>
          <div className="flex gap-1.5">
            {Object.entries(MesaStatusLabels).map(([key, val]) => (
              <Badge key={key} className={cn('text-xs', val.className)}>{val.label}</Badge>
            ))}
          </div>
        </div>

        {/* Grid de mesas */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {mesas.map((mesa, index) => {
            const status = MesaStatusLabels[mesa.status];
            return (
              <Card
                key={mesa.id}
                className={cn(
                  'cursor-pointer card-lift shadow-card h-full animate-fade-in-up',
                  mesa.status === 'ocupada' && 'border-destructive/50',
                  mesa.status === 'livre' && 'border-success/50',
                )}
                style={{ animationDelay: `${(index % 5) * 80}ms` }}
                onClick={() => handleMesaClick(mesa)}
              >
                <CardContent className="p-4 flex flex-col items-center gap-2">
                  <div className={cn('flex items-center justify-center w-10 h-10 rounded-full text-lg font-bold', status.className)}>
                    {mesa.numero}
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-semibold text-foreground">Mesa {mesa.numero}</p>
                    <p className="text-xs text-muted-foreground">{mesa.capacidade} lugares</p>
                    {mesa.localizacao && (
                      <p className="text-xs text-muted-foreground">{mesa.localizacao}</p>
                    )}
                  </div>
                  <Badge className={cn('text-xs', status.className)}>{status.label}</Badge>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Dialog Abrir Mesa */}
      <Dialog open={dialogAbrirMesa} onOpenChange={setDialogAbrirMesa}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-balance">Abrir Mesa {mesaSelecionada?.numero}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-sm font-normal">Observação (opcional)</Label>
              <Textarea
                placeholder="Ex: cliente VIP, aniversário..."
                value={observacao}
                onChange={e => setObservacao(e.target.value)}
                className="mt-1.5"
                rows={2}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialogAbrirMesa(false)}>Cancelar</Button>
            <Button onClick={abrirMesa} disabled={loading}>
              <Plus className="w-4 h-4 mr-1" />
              Abrir Mesa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Comanda */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-2xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-balance">
              Mesa {mesaSelecionada?.numero} — Comanda #{comandaAtiva?.numero}
              {comandaAtiva && (
                <Badge
                  variant={PedidoStatusLabels[comandaAtiva.status]?.variant ?? 'secondary'}
                  className="ml-2 text-xs"
                >
                  {PedidoStatusLabels[comandaAtiva.status]?.label}
                </Badge>
              )}
            </DialogTitle>
          </DialogHeader>

          {/* Adicionar item */}
          <div className="space-y-3 bg-muted/50 rounded-lg p-3">
            <p className="text-sm font-semibold flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Adicionar produto
            </p>
            <div className="grid grid-cols-2 gap-2">
              <div className="col-span-2">
                <Select value={selectedProduto} onValueChange={setSelectedProduto}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Escolha o produto..." />
                  </SelectTrigger>
                  <SelectContent>
                    {produtos.map(p => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.nome} — R$ {p.preco_venda.toFixed(2)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Input
                type="number"
                min="1"
                value={quantidade}
                onChange={e => setQuantidade(e.target.value)}
                placeholder="Qtd"
                className="h-9"
              />
              <Input
                value={obsItem}
                onChange={e => setObsItem(e.target.value)}
                placeholder="Obs. do item"
                className="h-9"
              />
            </div>
            <Button size="sm" onClick={adicionarItem} disabled={!selectedProduto || loading} className="w-full">
              <Plus className="w-4 h-4 mr-1" /> Adicionar
            </Button>
          </div>

          {/* Lista de itens */}
          <div className="space-y-2">
            <p className="text-sm font-semibold flex items-center gap-1.5">
              <ShoppingCart className="w-4 h-4" /> Itens ({itensComanda.length})
            </p>
            {itensComanda.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">Nenhum item adicionado</p>
            ) : (
              <ScrollArea className="max-h-48">
                <div className="space-y-1.5">
                  {itensComanda.map(item => (
                    <div key={item.id} className="flex items-center gap-2 bg-card rounded-lg p-2.5 border border-border">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{item.produto?.nome ?? '—'}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.quantidade}x R$ {item.preco_unitario.toFixed(2)} = R$ {item.subtotal.toFixed(2)}
                        </p>
                        {item.observacao && (
                          <p className="text-xs text-muted-foreground italic">{item.observacao}</p>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:bg-destructive/10 shrink-0"
                        title="Cancelar item com senha de administrador"
                        onClick={() => solicitarRemoverItem(item)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>

          <Separator />

          {/* Total e ações */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold">Total</span>
              <span className="text-lg font-bold text-primary">R$ {total.toFixed(2)}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                onClick={enviarCozinha}
                disabled={itensComanda.length === 0 || loading}
                className="h-9"
              >
                <ChefHat className="w-4 h-4 mr-1" />
                Cozinha
              </Button>
              <Button
                variant="outline"
                onClick={imprimirComanda}
                disabled={itensComanda.length === 0}
                className="h-9"
              >
                <Printer className="w-4 h-4 mr-1" />
                Imprimir
              </Button>
              <Button
                variant="outline"
                onClick={() => fecharComanda('dinheiro')}
                disabled={total === 0 || loading}
                className="h-9 text-success border-success hover:bg-success/10"
              >
                <Receipt className="w-4 h-4 mr-1" />
                Dinheiro
              </Button>
              <Button
                variant="outline"
                onClick={() => fecharComanda('cartao_debito')}
                disabled={total === 0 || loading}
                className="h-9"
              >
                <CheckCircle className="w-4 h-4 mr-1" />
                Débito
              </Button>
              <Button
                onClick={() => fecharComanda('pix')}
                disabled={total === 0 || loading}
                className="h-9"
              >
                <CheckCircle className="w-4 h-4 mr-1" />
                PIX
              </Button>
              <Button
                variant="outline"
                onClick={() => { setClienteCredId(''); setClienteCredNome(''); setNumParcelasCredMesa('1'); setDialogCredAberto(true); }}
                disabled={total === 0 || loading}
                className="h-9 col-span-2 border-warning/50 text-warning hover:bg-warning/10"
              >
                <CreditCard className="w-4 h-4 mr-1" />
                Fiado / Crediário
              </Button>
              <Button
                variant="destructive"
                onClick={solicitarCancelarMesa}
                disabled={loading}
                className="h-9 col-span-2 gap-1.5 font-semibold"
              >
                <ShieldAlert className="w-4 h-4" />
                Cancelar Mesa & Comanda (Requer Senha Admin)
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog Crediário */}
      <Dialog open={dialogCredAberto} onOpenChange={setDialogCredAberto}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-warning" />
              Fechar como Fiado / Crediário
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-warning/10 border border-warning/30">
              <p className="text-sm font-medium text-warning">
                Total: R$ {total.toFixed(2)}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Mesa {mesaSelecionada?.numero} — #{comandaAtiva?.numero}</p>
            </div>

            <div className="space-y-1.5">
              <Label>Cliente *</Label>
              {clientes.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nenhum cliente cadastrado. Cadastre abaixo.</p>
              ) : (
                <Select value={clienteCredId} onValueChange={v => {
                  setClienteCredId(v);
                  const c = clientes.find(cl => cl.id === v);
                  if (c) setClienteCredNome(c.nome);
                }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecionar cliente..." />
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
                setClienteCredId(c.id);
                setClienteCredNome(c.nome);
              }}
            />

            <div className="space-y-1.5">
              <Label>Número de parcelas</Label>
              <Select value={numParcelasCredMesa} onValueChange={setNumParcelasCredMesa}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1,2,3,4,5,6].map(n => (
                    <SelectItem key={n} value={String(n)}>
                      {n}x de R$ {(total / n).toFixed(2)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setDialogCredAberto(false)}>
                <X className="w-4 h-4 mr-1" /> Cancelar
              </Button>
              <Button
                className="flex-1 bg-warning text-warning-foreground hover:bg-warning/90"
                disabled={loading || !clienteCredId}
                onClick={() => fecharComanda('fiado')}
              >
                <CreditCard className="w-4 h-4 mr-1" />
                Confirmar Fiado
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal de Confirmação com Senha de Administrador (Supervisor Override) */}
      {cancelDialogTarget && (
        <AdminPasswordDialog
          open={!!cancelDialogTarget}
          onOpenChange={(open) => !open && setCancelDialogTarget(null)}
          tipo={cancelDialogTarget.tipo}
          titulo="Autorização de Cancelamento"
          descricaoItem={cancelDialogTarget.descricao}
          valorItem={cancelDialogTarget.valor}
          onSuccess={executarCancelamentoAutorizado}
        />
      )}

      {/* Modal de Impressão Térmica 80mm / 58mm */}
      <ThermalReceiptModal
        open={showThermalModal}
        onOpenChange={setShowThermalModal}
        data={thermalData}
        empresaConfig={empresaConfig}
      />
    </MainLayout>
  );
};

export default MesasPage;
