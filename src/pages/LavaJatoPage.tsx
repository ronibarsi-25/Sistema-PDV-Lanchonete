import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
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
import { Separator } from '@/components/ui/separator';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import type { FilaVeiculo, Servico, VeiculoServico, Cliente } from '@/types/types';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import {
  Plus, Trash2, Car, CheckCircle, Clock,
  Wrench, Phone, User, RefreshCw, Play, X, CreditCard,
  FileSpreadsheet, ArrowRight, ShieldAlert,
} from 'lucide-react';
import ClienteInlineCadastro from '@/components/ClienteInlineCadastro';
import { AdminPasswordDialog } from '@/components/auth/AdminPasswordDialog';

const statusConfig: Record<string, { label: string; className: string; icon: React.ElementType }> = {
  aguardando: { label: 'Aguardando', className: 'bg-warning text-warning-foreground', icon: Clock },
  em_atendimento: { label: 'Em Atendimento', className: 'bg-info text-info-foreground', icon: Play },
  concluido: { label: 'Concluído', className: 'bg-success text-success-foreground', icon: CheckCircle },
  cancelado: { label: 'Cancelado', className: 'bg-destructive text-destructive-foreground', icon: X },
};

interface VeiculoComServicos extends FilaVeiculo {
  servicos?: (VeiculoServico & { servico?: Servico })[];
}

const LavaJatoPage: React.FC = () => {
  const [fila, setFila] = useState<VeiculoComServicos[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pagamentoDialog, setPagamentoDialog] = useState<VeiculoComServicos | null>(null);
  const [loading, setLoading] = useState(false);
  const { notify, requestPermission } = usePushNotifications();
  const [cancelDialogTarget, setCancelDialogTarget] = useState<VeiculoComServicos | null>(null);

  // crediário dialog state
  const [dialogCredLJ, setDialogCredLJ] = useState(false);
  const [veiculoParaFiado, setVeiculoParaFiado] = useState<VeiculoComServicos | null>(null);
  const [clienteCredLJId, setClienteCredLJId] = useState('');
  const [clienteCredLJNome, setClienteCredLJNome] = useState('');
  const [numParcelasLJ, setNumParcelasLJ] = useState('1');

  // form state
  const [placa, setPlaca] = useState('');
  const [modelo, setModelo] = useState('');
  const [cor, setCor] = useState('');
  const [clienteNome, setClienteNome] = useState('');
  const [clienteTelefone, setClienteTelefone] = useState('');
  const [observacao, setObservacao] = useState('');
  const [selectedServico, setSelectedServico] = useState('');
  const [servicosSelecionados, setServicosSelecionados] = useState<Array<{ servico: Servico; quantidade: number }>>([]);

  useEffect(() => {
    loadData();
    const channel = supabase.channel('lavajato-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fila_veiculos' }, loadFila)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const loadClientes = useCallback(async () => {
    const { data } = await supabase.from('clientes').select('*').order('nome');
    setClientes(Array.isArray(data) ? data as Cliente[] : []);
  }, []);

  const loadData = async () => {
    await Promise.all([loadFila(), loadServicos(), loadClientes()]);
  };

  const loadFila = async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('fila_veiculos')
        .select('*, servicos:veiculo_servicos(*, servico:servicos(*))')
        .in('status', ['aguardando', 'em_atendimento'])
        .order('posicao');
      setFila(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  };

  const loadServicos = async () => {
    const { data } = await supabase.from('servicos').select('*').eq('ativo', true).order('nome');
    setServicos(Array.isArray(data) ? data : []);
  };

  const adicionarServico = () => {
    const svc = servicos.find(s => s.id === selectedServico);
    if (!svc) return;
    if (servicosSelecionados.some(s => s.servico.id === selectedServico)) {
      toast.error('Serviço já adicionado.');
      return;
    }
    setServicosSelecionados(prev => [...prev, { servico: svc, quantidade: 1 }]);
    setSelectedServico('');
  };

  const removerServico = (id: string) => {
    setServicosSelecionados(prev => prev.filter(s => s.servico.id !== id));
  };

  const totalServicos = servicosSelecionados.reduce((s, i) => s + i.servico.preco_venda * i.quantidade, 0);

  const adicionarVeiculo = async () => {
    if (!placa.trim() || !modelo.trim() || !clienteNome.trim()) {
      toast.error('Preencha placa, modelo e nome do cliente.');
      return;
    }
    if (servicosSelecionados.length === 0) {
      toast.error('Selecione ao menos um serviço.');
      return;
    }
    setLoading(true);
    try {
      const { data: veiculo, error } = await supabase
        .from('fila_veiculos')
        .insert({
          placa: placa.toUpperCase(),
          modelo,
          cor: cor || null,
          cliente_nome: clienteNome,
          cliente_telefone: clienteTelefone || null,
          observacao: observacao || null,
          total: totalServicos,
        })
        .select()
        .single();
      if (error) throw error;

      for (const item of servicosSelecionados) {
        // subtotal é coluna gerada pelo banco (quantidade * preco_unitario) — não incluir no INSERT
        await supabase.from('veiculo_servicos').insert({
          veiculo_id: veiculo.id,
          servico_id: item.servico.id,
          quantidade: item.quantidade,
          preco_unitario: item.servico.preco_venda,
        });
      }

      toast.success(`Veículo ${placa.toUpperCase()} adicionado à fila!`);
      resetForm();
      setDialogOpen(false);
      await loadFila();
    } catch (err: any) {
      toast.error('Erro ao adicionar veículo: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const iniciarAtendimento = async (veiculo: VeiculoComServicos) => {
    await supabase.from('fila_veiculos').update({
      status: 'em_atendimento',
      iniciado_em: new Date().toISOString(),
    }).eq('id', veiculo.id);
    await loadFila();
    toast.success(`Atendimento de ${veiculo.placa} iniciado!`);
  };

  const concluirServico = async (veiculo: VeiculoComServicos, formaPagamento: string) => {
    if (formaPagamento === 'fiado' && !clienteCredLJId) {
      toast.error('Selecione um cliente cadastrado para fiado');
      return;
    }
    await supabase.from('fila_veiculos').update({
      status: 'concluido',
      forma_pagamento: formaPagamento,
      pago: true,
      pago_em: new Date().toISOString(),
      concluido_em: new Date().toISOString(),
    }).eq('id', veiculo.id);

    const { error: vendaErrLJ } = await supabase.from('vendas').insert({
      tipo: 'lavajato',
      referencia_id: veiculo.id,
      total: veiculo.total,
      forma_pagamento: formaPagamento,
    });
    if (vendaErrLJ) { toast.error('Erro ao registrar venda: ' + vendaErrLJ.message); return; }

    // Crediário automático quando fiado
    if (formaPagamento === 'fiado') {
      const cliente = clientes.find(c => c.id === clienteCredLJId);
      const nomeCliente = cliente?.nome ?? veiculo.cliente_nome;
      const nParcelas = parseInt(numParcelasLJ) || 1;
      const { data: credData } = await supabase
        .from('crediario')
        .insert({
          cliente_id: clienteCredLJId,
          cliente_nome: nomeCliente,
          descricao: `Lava-Jato — ${veiculo.placa} ${veiculo.modelo ?? ''}`.trim(),
          valor_total: veiculo.total,
          num_parcelas: nParcelas,
          data_venda: new Date().toISOString().split('T')[0],
        })
        .select()
        .maybeSingle();

      if (credData) {
        const valorParc = parseFloat((veiculo.total / nParcelas).toFixed(2));
        const parcelas = Array.from({ length: nParcelas }, (_, i) => {
          const venc = new Date();
          venc.setMonth(venc.getMonth() + i + 1);
          return {
            crediario_id: credData.id,
            numero: i + 1,
            valor: i === nParcelas - 1
              ? parseFloat((veiculo.total - valorParc * (nParcelas - 1)).toFixed(2))
              : valorParc,
            vencimento: venc.toISOString().split('T')[0],
            status: 'pendente',
          };
        });
        await supabase.from('crediario_parcelas').insert(parcelas);
        toast.success(`Crediário criado: ${nParcelas}x R$ ${valorParc.toFixed(2)}`);
      }
      // Reset crediário state
      setClienteCredLJId('');
      setClienteCredLJNome('');
      setNumParcelasLJ('1');
      setDialogCredLJ(false);
      setVeiculoParaFiado(null);
    }

    // Programa de fidelidade: adicionar pontos ao cliente
    if (clienteCredLJId && formaPagamento !== 'fiado') {
      const { data: cfg } = await supabase.from('empresa_config').select('pontos_por_real').maybeSingle();
      const ptsPorReal = (cfg?.pontos_por_real as number) ?? 1;
      const pts = Math.floor(veiculo.total * ptsPorReal);
      if (pts > 0) {
        await supabase.rpc('adicionar_pontos_cliente', {
          p_cliente_id: clienteCredLJId,
          p_pontos: pts,
        });
      }
    }

    toast.success(`Veículo ${veiculo.placa} concluído! Total: R$ ${veiculo.total.toFixed(2)}`);
    await requestPermission();
    notify(`🚗 Lava-Jato pago — ${veiculo.placa}`, {
      body: `${formaPagamento === 'fiado' ? '📋 Fiado' : formaPagamento.toUpperCase()} · R$ ${veiculo.total.toFixed(2)}`,
      tag: `lavajato-${veiculo.id}`,
      data: { url: '/caixa' },
    });
    setPagamentoDialog(null);
    await loadFila();
  };

  const cancelarVeiculo = async (veiculo: VeiculoComServicos) => {
    setCancelDialogTarget(veiculo);
  };

  const executarCancelamentoVeiculo = async () => {
    if (!cancelDialogTarget) return;
    await supabase.from('fila_veiculos').update({ status: 'cancelado' }).eq('id', cancelDialogTarget.id);
    await loadFila();
    toast.info(`Veículo ${cancelDialogTarget.placa} cancelado com autorização.`);
    setCancelDialogTarget(null);
  };

  const resetForm = () => {
    setPlaca('');
    setModelo('');
    setCor('');
    setClienteNome('');
    setClienteTelefone('');
    setObservacao('');
    setServicosSelecionados([]);
  };

  const aguardando = fila.filter(v => v.status === 'aguardando');
  const emAtendimento = fila.filter(v => v.status === 'em_atendimento');

  return (
    <MainLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-balance">Fila Lava-Jato</h2>
            <p className="text-sm text-muted-foreground">
              {fila.length} veículo{fila.length !== 1 ? 's' : ''} na fila
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={loadFila} disabled={loading}>
              <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
              <span className="sr-only md:not-sr-only ml-1">Atualizar</span>
            </Button>
            <Button size="sm" className="bg-lavajato text-lavajato-foreground hover:bg-lavajato/90" onClick={() => { resetForm(); setDialogOpen(true); }}>
              <Plus className="w-4 h-4 mr-1" />
              Novo Veículo
            </Button>
          </div>
        </div>

        {/* Banner de Acesso Rápido a Convênios & Planilhas */}
        <div className="flex items-center justify-between p-3 bg-muted/60 border rounded-lg hover:border-primary/40 transition-colors">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-primary/10 text-primary rounded-md">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Planilhas & Clientes Conveniados do Lava-Jato
              </p>
              <p className="text-xs text-muted-foreground">
                Atlas Engenharia, Caesar, Consominas, Copasa, Franzen, Infra, Valenet e frotas corporativas
              </p>
            </div>
          </div>
          <Button asChild size="sm" variant="outline" className="gap-1 text-xs shrink-0">
            <Link to="/convenios-lavajato">
              <span>Abrir Planilhas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </Button>
        </div>

        {/* Em atendimento */}
        {emAtendimento.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-info flex items-center gap-1.5">
              <Play className="w-4 h-4" /> Em Atendimento ({emAtendimento.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {emAtendimento.map(veiculo => (
                <VeiculoCard
                  key={veiculo.id}
                  veiculo={veiculo}
                  onConcluir={() => setPagamentoDialog(veiculo)}
                  onCancelar={() => cancelarVeiculo(veiculo)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Fila de espera */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-warning flex items-center gap-1.5">
            <Clock className="w-4 h-4" /> Aguardando ({aguardando.length})
          </h3>
          {aguardando.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              <Car className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">Fila vazia</p>
              <p className="text-sm">Adicione veículos para iniciar o atendimento</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {aguardando.map((veiculo, idx) => (
                <VeiculoCard
                  key={veiculo.id}
                  veiculo={veiculo}
                  posicao={idx + 1}
                  onIniciar={() => iniciarAtendimento(veiculo)}
                  onCancelar={() => cancelarVeiculo(veiculo)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Dialog Adicionar Veículo */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-balance">Adicionar Veículo à Fila</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label className="text-sm font-normal">Placa *</Label>
                <Input value={placa} onChange={e => setPlaca(e.target.value.toUpperCase())} placeholder="ABC-1234" className="h-9 uppercase" maxLength={8} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm font-normal">Modelo *</Label>
                <Input value={modelo} onChange={e => setModelo(e.target.value)} placeholder="Ex: Gol, HB20..." className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm font-normal">Cor</Label>
                <Input value={cor} onChange={e => setCor(e.target.value)} placeholder="Branco, Preto..." className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm font-normal">Telefone</Label>
                <Input value={clienteTelefone} onChange={e => setClienteTelefone(e.target.value)} placeholder="(00) 00000-0000" className="h-9" />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label className="text-sm font-normal">Nome do cliente *</Label>
                <Input value={clienteNome} onChange={e => setClienteNome(e.target.value)} placeholder="Nome do proprietário" className="h-9" />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label className="text-sm font-normal">Observação</Label>
                <Textarea value={observacao} onChange={e => setObservacao(e.target.value)} placeholder="Opcional" rows={2} />
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <p className="text-sm font-semibold">Serviços *</p>
              <div className="flex gap-2">
                <Select value={selectedServico} onValueChange={setSelectedServico}>
                  <SelectTrigger className="h-9 flex-1">
                    <SelectValue placeholder="Selecione o serviço..." />
                  </SelectTrigger>
                  <SelectContent>
                    {servicos.map(s => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.nome} — R$ {s.preco_venda.toFixed(2)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button size="sm" onClick={adicionarServico} disabled={!selectedServico} className="h-9 shrink-0">
                  <Plus className="w-4 h-4" />
                </Button>
              </div>

              {servicosSelecionados.length > 0 ? (
                <div className="space-y-1.5">
                  {servicosSelecionados.map(item => (
                    <div key={item.servico.id} className="flex items-center gap-2 bg-muted rounded-lg px-3 py-2">
                      <Wrench className="w-3.5 h-3.5 text-lavajato shrink-0" />
                      <span className="flex-1 text-sm">{item.servico.nome}</span>
                      <span className="text-sm font-medium">R$ {item.servico.preco_venda.toFixed(2)}</span>
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => removerServico(item.servico.id)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))}
                  <div className="flex justify-between text-sm font-semibold px-1 pt-1">
                    <span>Total</span>
                    <span className="text-lavajato">R$ {totalServicos.toFixed(2)}</span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground text-center py-2">Nenhum serviço selecionado</p>
              )}
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={adicionarVeiculo} disabled={loading} className="bg-lavajato text-lavajato-foreground hover:bg-lavajato/90">
              <Car className="w-4 h-4 mr-1" />
              {loading ? 'Adicionando...' : 'Adicionar à Fila'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Pagamento */}
      <Dialog open={!!pagamentoDialog} onOpenChange={open => !open && setPagamentoDialog(null)}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-balance">Fechar — {pagamentoDialog?.placa}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="bg-muted rounded-lg p-3 space-y-2">
              {(pagamentoDialog?.servicos ?? []).map(s => (
                <div key={s.id} className="flex justify-between text-sm">
                  <span>{s.servico?.nome}</span>
                  <span>R$ {s.subtotal?.toFixed(2)}</span>
                </div>
              ))}
              <Separator />
              <div className="flex justify-between font-bold">
                <span>Total</span>
                <span className="text-lavajato">R$ {pagamentoDialog?.total.toFixed(2)}</span>
              </div>
            </div>
            <p className="text-sm font-semibold">Forma de pagamento</p>
            <div className="grid grid-cols-2 gap-2">
              {(['dinheiro', 'pix', 'cartao_debito', 'cartao_credito'] as const).map(forma => (
                <Button
                  key={forma}
                  variant="outline"
                  className="h-9 text-xs"
                  onClick={() => pagamentoDialog && concluirServico(pagamentoDialog, forma)}
                >
                  {forma === 'dinheiro' ? 'Dinheiro' : forma === 'pix' ? 'PIX' : forma === 'cartao_debito' ? 'Débito' : 'Crédito'}
                </Button>
              ))}
              <Button
                variant="outline"
                className="h-9 text-xs col-span-2 border-warning/50 text-warning hover:bg-warning/10"
                onClick={() => {
                  if (!pagamentoDialog) return;
                  setVeiculoParaFiado(pagamentoDialog);
                  setClienteCredLJId('avulso');
                  setClienteCredLJNome(pagamentoDialog.cliente_nome ?? '');
                  setNumParcelasLJ('1');
                  setDialogCredLJ(true);
                }}
              >
                <CreditCard className="w-3.5 h-3.5 mr-1" />
                Fiado / Crediário
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Dialog Crediário Lava-Jato ────────────────────────────────────── */}
      <Dialog open={dialogCredLJ} onOpenChange={setDialogCredLJ}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-warning">
              <CreditCard className="w-4 h-4" /> Registrar Crediário
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Veículo: <strong>{veiculoParaFiado?.placa}</strong> — Total:{' '}
              <strong className="text-primary">R$ {veiculoParaFiado?.total.toFixed(2)}</strong>
            </p>
            <div className="space-y-1.5">
              <Label className="text-xs">Cliente *</Label>
              {clientes.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nenhum cliente cadastrado. Cadastre abaixo.</p>
              ) : (
                <Select value={clienteCredLJId} onValueChange={v => {
                  setClienteCredLJId(v);
                  const c = clientes.find(cl => cl.id === v);
                  setClienteCredLJNome(c?.nome ?? veiculoParaFiado?.cliente_nome ?? '');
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
                setClienteCredLJId(c.id);
                setClienteCredLJNome(c.nome);
              }}
              prefillNome={veiculoParaFiado?.cliente_nome ?? ''}
            />
            <div className="space-y-1.5">
              <Label className="text-xs">Parcelas</Label>
              <Select value={numParcelasLJ} onValueChange={setNumParcelasLJ}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[1,2,3,4,5,6].map(n => (
                    <SelectItem key={n} value={String(n)}>
                      {n}x de R$ {veiculoParaFiado ? (veiculoParaFiado.total / n).toFixed(2) : '0,00'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setDialogCredLJ(false)}>
              Cancelar
            </Button>
            <Button
              className="flex-1 border-warning/50 bg-warning/10 text-warning hover:bg-warning/20"
              disabled={!clienteCredLJId}
              onClick={() => {
                if (veiculoParaFiado) concluirServico(veiculoParaFiado, 'fiado');
              }}
            >
              Confirmar Fiado
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de autorização com senha de administrador */}
      {cancelDialogTarget && (
        <AdminPasswordDialog
          open={!!cancelDialogTarget}
          onOpenChange={(open) => !open && setCancelDialogTarget(null)}
          tipo="servico_lavajato"
          titulo="Autorização para Cancelar Veículo / Serviço"
          descricaoItem={`Veículo ${cancelDialogTarget.placa} (${cancelDialogTarget.modelo || 'Sem modelo'}) — Total: R$ ${cancelDialogTarget.total.toFixed(2)}`}
          valorItem={cancelDialogTarget.total}
          referenciaId={cancelDialogTarget.id}
          onSuccess={executarCancelamentoVeiculo}
        />
      )}
    </MainLayout>
  );
};

interface VeiculoCardProps {
  veiculo: VeiculoComServicos;
  posicao?: number;
  onIniciar?: () => void;
  onConcluir?: () => void;
  onCancelar?: () => void;
}

const VeiculoCard: React.FC<VeiculoCardProps> = ({ veiculo, posicao, onIniciar, onConcluir, onCancelar }) => {
  const status = statusConfig[veiculo.status];
  const StatusIcon = status.icon;

  const tempoEspera = veiculo.iniciado_em
    ? Math.floor((Date.now() - new Date(veiculo.iniciado_em).getTime()) / 60000)
    : Math.floor((Date.now() - new Date(veiculo.created_at).getTime()) / 60000);

  return (
    <Card className="h-full flex flex-col shadow-card">
      <CardHeader className="pb-2 pt-3 px-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {posicao && (
              <div className="flex items-center justify-center w-6 h-6 rounded-full bg-warning text-warning-foreground text-xs font-bold shrink-0">
                {posicao}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-bold text-foreground">{veiculo.placa}</p>
              <p className="text-xs text-muted-foreground truncate">{veiculo.modelo} {veiculo.cor ? `• ${veiculo.cor}` : ''}</p>
            </div>
          </div>
          <Badge className={cn('text-xs shrink-0', status.className)}>
            <StatusIcon className="w-3 h-3 mr-1" />
            {status.label}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col px-4 pb-3 gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <User className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{veiculo.cliente_nome}</span>
          </div>
          {veiculo.cliente_telefone && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Phone className="w-3.5 h-3.5 shrink-0" />
              {veiculo.cliente_telefone}
            </div>
          )}
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span className={cn(tempoEspera > 30 ? 'text-destructive font-medium' : '')}>{tempoEspera} min</span>
          </div>
        </div>

        <div className="space-y-0.5">
          {(veiculo.servicos ?? []).map(s => (
            <div key={s.id} className="flex items-center gap-1.5 text-xs">
              <Wrench className="w-3 h-3 text-lavajato shrink-0" />
              <span className="truncate">{s.servico?.nome}</span>
              <span className="ml-auto text-muted-foreground">R$ {s.subtotal?.toFixed(2)}</span>
            </div>
          ))}
        </div>

        <div className="flex justify-between text-sm font-bold mt-auto pt-1 border-t border-border">
          <span>Total</span>
          <span className="text-lavajato">R$ {veiculo.total.toFixed(2)}</span>
        </div>

        <div className="flex gap-1.5">
          {onIniciar && (
            <Button size="sm" className="flex-1 h-8 text-xs bg-lavajato text-lavajato-foreground hover:bg-lavajato/90" onClick={onIniciar}>
              <Play className="w-3.5 h-3.5 mr-1" /> Iniciar
            </Button>
          )}
          {onConcluir && (
            <Button size="sm" className="flex-1 h-8 text-xs bg-success text-success-foreground hover:bg-success/90" onClick={onConcluir}>
              <CheckCircle className="w-3.5 h-3.5 mr-1" /> Concluir
            </Button>
          )}
          {onCancelar && (
            <Button size="sm" variant="ghost" className="h-8 text-xs text-destructive hover:bg-destructive/10 px-2" onClick={onCancelar}>
              <X className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default LavaJatoPage;
