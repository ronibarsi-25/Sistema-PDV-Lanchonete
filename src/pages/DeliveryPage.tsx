import React, { useEffect, useState } from 'react';
import { supabase } from '@/db/supabase';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import type { DeliveryPedido, DeliveryItem, Produto } from '@/types/types';
import { Plus, Trash2, Bike, Package, CheckCircle, MapPin, Phone, Clock, RefreshCw } from 'lucide-react';
import { usePushNotifications } from '@/hooks/usePushNotifications';

const statusConfig: Record<string, { label: string; className: string; next?: string; nextLabel?: string }> = {
  recebido: { label: 'Recebido', className: 'bg-warning text-warning-foreground', next: 'em_preparo', nextLabel: 'Iniciar Preparo' },
  em_preparo: { label: 'Em Preparo', className: 'bg-info text-info-foreground', next: 'saiu_entrega', nextLabel: 'Saiu p/ Entrega' },
  saiu_entrega: { label: 'Saiu p/ Entrega', className: 'bg-primary text-primary-foreground', next: 'entregue', nextLabel: 'Confirmar Entrega' },
  entregue: { label: 'Entregue', className: 'bg-success text-success-foreground' },
  cancelado: { label: 'Cancelado', className: 'bg-destructive text-destructive-foreground' },
};

interface DeliveryPedidoComItens extends DeliveryPedido {
  itens?: (DeliveryItem & { produto?: Produto })[];
}

const DeliveryPage: React.FC = () => {
  const [pedidos, setPedidos] = useState<DeliveryPedidoComItens[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pedidoSelecionado, setPedidoSelecionado] = useState<DeliveryPedidoComItens | null>(null);
  const [loading, setLoading] = useState(false);
  const { notify, requestPermission } = usePushNotifications();

  // Form state
  const [clienteNome, setClienteNome] = useState('');
  const [clienteTelefone, setClienteTelefone] = useState('');
  const [enderecoEntrega, setEnderecoEntrega] = useState('');
  const [bairro, setBairro] = useState('');
  const [observacao, setObservacao] = useState('');
  const [taxaEntrega, setTaxaEntrega] = useState('5');
  const [selectedProduto, setSelectedProduto] = useState('');
  const [quantidade, setQuantidade] = useState('1');
  const [obsItem, setObsItem] = useState('');
  const [itensPendentes, setItensPendentes] = useState<Array<{ produto: Produto; quantidade: number; obs: string }>>([]);

  useEffect(() => {
    loadData();
    const channel = supabase.channel('delivery-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'delivery_pedidos' }, loadPedidos)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const loadData = async () => {
    await Promise.all([loadPedidos(), loadProdutos()]);
  };

  const loadPedidos = async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('delivery_pedidos')
        .select('*, itens:delivery_itens(*, produto:produtos(*))')
        .not('status', 'in', '(entregue,cancelado)')
        .order('created_at', { ascending: false });
      setPedidos(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  };

  const loadProdutos = async () => {
    const { data } = await supabase.from('produtos').select('*').eq('ativo', true).order('nome');
    setProdutos(Array.isArray(data) ? data : []);
  };

  const adicionarItemLista = () => {
    const produto = produtos.find(p => p.id === selectedProduto);
    if (!produto) return;
    setItensPendentes(prev => [...prev, { produto, quantidade: parseInt(quantidade) || 1, obs: obsItem }]);
    setSelectedProduto('');
    setQuantidade('1');
    setObsItem('');
  };

  const removerItemLista = (idx: number) => {
    setItensPendentes(prev => prev.filter((_, i) => i !== idx));
  };

  const totalPedido = itensPendentes.reduce((s, i) => s + i.produto.preco_venda * i.quantidade, 0) + parseFloat(taxaEntrega || '0');

  const criarPedido = async () => {
    if (!clienteNome.trim() || !clienteTelefone.trim() || !enderecoEntrega.trim()) {
      toast.error('Preencha nome, telefone e endereço.');
      return;
    }
    if (itensPendentes.length === 0) {
      toast.error('Adicione ao menos um produto ao pedido.');
      return;
    }
    setLoading(true);
    try {
      const subtotal = itensPendentes.reduce((s, i) => s + i.produto.preco_venda * i.quantidade, 0);
      const { data: pedido, error } = await supabase.from('delivery_pedidos').insert({
        cliente_nome: clienteNome,
        cliente_telefone: clienteTelefone,
        endereco_entrega: enderecoEntrega,
        bairro: bairro || null,
        observacao: observacao || null,
        taxa_entrega: parseFloat(taxaEntrega) || 0,
        total: subtotal + parseFloat(taxaEntrega || '0'),
      }).select().single();
      if (error) throw error;

      for (const item of itensPendentes) {
        const qty = item.quantidade;
        // subtotal é coluna gerada pelo banco (quantidade * preco_unitario) — não incluir no INSERT
        await supabase.from('delivery_itens').insert({
          pedido_id: pedido.id,
          produto_id: item.produto.id,
          quantidade: qty,
          preco_unitario: item.produto.preco_venda,
          observacao: item.obs || null,
        });
      }

      toast.success('Pedido de delivery criado!');
      resetForm();
      setDialogOpen(false);
      await loadPedidos();
    } catch (err: any) {
      toast.error('Erro ao criar pedido: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const avancarStatus = async (pedido: DeliveryPedidoComItens) => {
    const config = statusConfig[pedido.status];
    if (!config.next) return;
    await supabase.from('delivery_pedidos').update({ status: config.next }).eq('id', pedido.id);
    await loadPedidos();
    toast.success(`Pedido #${pedido.numero} atualizado!`);
  };

  const fecharPedido = async (pedido: DeliveryPedidoComItens, formaPagamento: string) => {
    await supabase.from('delivery_pedidos').update({
      status: 'entregue',
      forma_pagamento: formaPagamento,
      pago: true,
      pago_em: new Date().toISOString(),
    }).eq('id', pedido.id);

    const { error: vendaErrDel } = await supabase.from('vendas').insert({
      tipo: 'delivery',
      referencia_id: pedido.id,
      total: pedido.total,
      forma_pagamento: formaPagamento,
    });
    if (vendaErrDel) { toast.error('Erro ao registrar venda: ' + vendaErrDel.message); return; }

    toast.success(`Delivery #${pedido.numero} entregue e pago!`);
    // Notificação push para o caixa
    await requestPermission();
    notify(`🛵 Delivery pago — #${pedido.numero}`, {
      body: `${formaPagamento === 'fiado' ? '📋 Fiado' : formaPagamento.toUpperCase()} · R$ ${pedido.total.toFixed(2)} · ${pedido.cliente_nome}`,
      tag: `delivery-${pedido.id}`,
      data: { url: '/caixa' },
    });
    setPedidoSelecionado(null);
    await loadPedidos();
  };

  const resetForm = () => {
    setClienteNome('');
    setClienteTelefone('');
    setEnderecoEntrega('');
    setBairro('');
    setObservacao('');
    setTaxaEntrega('5');
    setItensPendentes([]);
  };

  return (
    <MainLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-balance">Delivery</h2>
            <p className="text-sm text-muted-foreground">Gerenciar pedidos de entrega</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={loadPedidos} disabled={loading}>
              <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
              <span className="sr-only md:not-sr-only ml-1">Atualizar</span>
            </Button>
            <Button size="sm" onClick={() => { resetForm(); setDialogOpen(true); }}>
              <Plus className="w-4 h-4 mr-1" />
              Novo Pedido
            </Button>
          </div>
        </div>

        {pedidos.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <Bike className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="font-medium">Nenhum pedido ativo</p>
            <p className="text-sm">Clique em "Novo Pedido" para adicionar</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {pedidos.map(pedido => {
              const config = statusConfig[pedido.status];
              return (
                <Card key={pedido.id} className="h-full flex flex-col shadow-card">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-sm text-balance">
                        Pedido #{pedido.numero}
                      </CardTitle>
                      <Badge className={cn('text-xs shrink-0', config.className)}>{config.label}</Badge>
                    </div>
                    <div className="space-y-1 mt-1">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Package className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-medium text-foreground">{pedido.cliente_nome}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Phone className="w-3.5 h-3.5 shrink-0" />
                        {pedido.cliente_telefone}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span className="line-clamp-1">{pedido.endereco_entrega}</span>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="flex-1 flex flex-col justify-between pt-0 space-y-2">
                    <div className="space-y-0.5">
                      {(pedido.itens ?? []).map(item => (
                        <div key={item.id} className="text-xs flex gap-1.5">
                          <span className="font-semibold text-primary">{item.quantidade}x</span>
                          <span>{item.produto?.nome}</span>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-2 mt-auto pt-2 border-t border-border">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Total</span>
                        <span className="font-bold">R$ {pedido.total.toFixed(2)}</span>
                      </div>
                      <div className="flex gap-1.5">
                        {config.next && (
                          <Button
                            size="sm"
                            className={cn('flex-1 h-8 text-xs', config.className)}
                            onClick={() => avancarStatus(pedido)}
                          >
                            {config.nextLabel}
                          </Button>
                        )}
                        {pedido.status === 'saiu_entrega' && (
                          <Button
                            size="sm"
                            className="flex-1 h-8 text-xs bg-success text-success-foreground hover:bg-success/90"
                            onClick={() => fecharPedido(pedido, 'dinheiro')}
                          >
                            <CheckCircle className="w-3.5 h-3.5 mr-1" />
                            Entregar + Pagar
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Dialog Novo Pedido */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-2xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-balance">Novo Pedido Delivery</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Cliente */}
            <div className="space-y-3">
              <p className="text-sm font-semibold">Dados do cliente</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="col-span-2 space-y-1.5">
                  <Label className="text-sm font-normal">Nome</Label>
                  <Input value={clienteNome} onChange={e => setClienteNome(e.target.value)} placeholder="Nome do cliente" className="h-9" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm font-normal">Telefone</Label>
                  <Input value={clienteTelefone} onChange={e => setClienteTelefone(e.target.value)} placeholder="(00) 00000-0000" className="h-9" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm font-normal">Taxa de entrega (R$)</Label>
                  <Input type="number" value={taxaEntrega} onChange={e => setTaxaEntrega(e.target.value)} className="h-9" />
                </div>
                <div className="col-span-2 space-y-1.5">
                  <Label className="text-sm font-normal">Endereço de entrega</Label>
                  <Input value={enderecoEntrega} onChange={e => setEnderecoEntrega(e.target.value)} placeholder="Rua, número..." className="h-9" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm font-normal">Bairro</Label>
                  <Input value={bairro} onChange={e => setBairro(e.target.value)} className="h-9" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm font-normal">Observação</Label>
                  <Input value={observacao} onChange={e => setObservacao(e.target.value)} placeholder="Opcional" className="h-9" />
                </div>
              </div>
            </div>

            <Separator />

            {/* Adicionar produtos */}
            <div className="space-y-3">
              <p className="text-sm font-semibold">Produtos</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="col-span-2">
                  <Select value={selectedProduto} onValueChange={setSelectedProduto}>
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="Selecione o produto..." />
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
                <Input type="number" min="1" value={quantidade} onChange={e => setQuantidade(e.target.value)} placeholder="Qtd" className="h-9" />
                <Input value={obsItem} onChange={e => setObsItem(e.target.value)} placeholder="Obs. item" className="h-9" />
              </div>
              <Button size="sm" onClick={adicionarItemLista} disabled={!selectedProduto} variant="outline" className="w-full">
                <Plus className="w-4 h-4 mr-1" /> Adicionar item
              </Button>

              {itensPendentes.length > 0 && (
                <div className="space-y-1.5">
                  {itensPendentes.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2 bg-muted rounded-lg px-3 py-2">
                      <span className="flex-1 text-sm">{item.quantidade}x {item.produto.nome}</span>
                      <span className="text-sm font-medium">R$ {(item.produto.preco_venda * item.quantidade).toFixed(2)}</span>
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => removerItemLista(idx)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))}
                  <div className="flex justify-between text-sm font-semibold px-1 pt-1">
                    <span>Total (c/ entrega)</span>
                    <span className="text-primary">R$ {totalPedido.toFixed(2)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={criarPedido} disabled={loading}>
              <Bike className="w-4 h-4 mr-1" />
              {loading ? 'Criando...' : 'Criar Pedido'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
};

export default DeliveryPage;
