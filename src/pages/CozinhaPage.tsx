import React, { useEffect, useState, useRef, useCallback } from 'react';
import { supabase } from '@/db/supabase';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import type { Comanda, ComandaItem } from '@/types/types';
import { ChefHat, Clock, CheckCircle, Loader2, RefreshCw, Volume2, VolumeX, BellRing } from 'lucide-react';

const statusConfig = {
  enviado_cozinha: { label: 'Aguardando', className: 'bg-warning text-warning-foreground', icon: Clock },
  em_preparo: { label: 'Preparando', className: 'bg-info text-info-foreground', icon: Loader2 },
  pronto: { label: 'Pronto!', className: 'bg-success text-success-foreground', icon: CheckCircle },
};

interface ComandaComItens extends Omit<Comanda, 'mesa'> {
  itens?: ComandaItem[];
  mesa?: { numero: number };
}

const CozinhaPage: React.FC = () => {
  const [pedidos, setPedidos] = useState<ComandaComItens[]>([]);
  const [loading, setLoading] = useState(true);
  const [somAtivo, setSomAtivo] = useState(true);
  const [novoAlerta, setNovoAlerta] = useState(false);
  const prevAguardandoIds = useRef<Set<string>>(new Set());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const alertTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Toca beep duplo via Web Audio API — sem arquivo externo */
  const tocarAlarme = useCallback(() => {
    if (!somAtivo) return;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioContext();
      }
      const ctx = audioCtxRef.current;
      // Dois beeps curtos
      [0, 0.35].forEach(delay => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.6, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.25);
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + 0.25);
      });
    } catch {
      // AudioContext pode não estar disponível em todos os browsers
    }
  }, [somAtivo]);

  /** Dispara alerta visual (pisca o header por 4s) */
  const dispararAlertaVisual = useCallback(() => {
    setNovoAlerta(true);
    if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
    alertTimerRef.current = setTimeout(() => setNovoAlerta(false), 4000);
  }, []);

  const loadPedidos = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('comandas')
        .select('*, mesa:mesas(numero), itens:comanda_itens(*, produto:produtos(nome))')
        .in('status', ['enviado_cozinha', 'em_preparo', 'pronto'])
        .order('created_at');
      const lista: ComandaComItens[] = Array.isArray(data) ? data : [];

      // Detectar novos pedidos em "aguardando" que não existiam antes
      const aguardandoAtual = new Set(
        lista.filter(p => p.status === 'enviado_cozinha').map(p => p.id)
      );
      const temNovo = [...aguardandoAtual].some(id => !prevAguardandoIds.current.has(id));
      if (temNovo && prevAguardandoIds.current.size > 0) {
        tocarAlarme();
        dispararAlertaVisual();
        toast('🔔 Novo pedido na cozinha!', {
          duration: 4000,
          style: { background: 'hsl(var(--warning))', color: 'hsl(var(--warning-foreground))' },
        });
      }
      prevAguardandoIds.current = aguardandoAtual;
      setPedidos(lista);
    } finally {
      setLoading(false);
    }
  }, [tocarAlarme, dispararAlertaVisual]);

  useEffect(() => {
    loadPedidos();
    const channel = supabase.channel('cozinha-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comandas' }, loadPedidos)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comanda_itens' }, loadPedidos)
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
      if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
    };
  }, [loadPedidos]);

  const atualizarStatus = async (comanda: ComandaComItens, novoStatus: string) => {
    await supabase.from('comandas').update({ status: novoStatus }).eq('id', comanda.id);
    if (novoStatus === 'em_preparo') {
      await supabase.from('comanda_itens').update({ status: 'em_preparo' }).eq('comanda_id', comanda.id);
    } else if (novoStatus === 'pronto') {
      await supabase.from('comanda_itens').update({ status: 'pronto' }).eq('comanda_id', comanda.id);
    }
    await loadPedidos();
    toast.success(`Comanda #${comanda.numero} → ${novoStatus === 'em_preparo' ? 'Em preparo' : 'Pronta'}!`);
  };

  const colunas = [
    { key: 'enviado_cozinha', label: 'Aguardando', color: 'border-warning' },
    { key: 'em_preparo', label: 'Em Preparo', color: 'border-info' },
    { key: 'pronto', label: 'Prontos', color: 'border-success' },
  ];

  return (
    <MainLayout>
      <div className="space-y-4">
        {/* Header com alerta visual e botão de som */}
        <div className={cn(
          'flex items-center justify-between gap-2 rounded-lg p-3 transition-colors duration-300',
          novoAlerta ? 'bg-warning/20 border border-warning' : 'bg-transparent'
        )}>
          <div className="flex items-center gap-2 min-w-0">
            {novoAlerta && (
              <span className="shrink-0 animate-bounce">
                <BellRing className="w-5 h-5 text-warning" />
              </span>
            )}
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-balance">Cozinha</h2>
              <p className="text-sm text-muted-foreground">
                {novoAlerta ? 'Novo pedido chegou!' : 'Gerenciar pedidos em tempo real'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSomAtivo(v => !v)}
              className={cn('h-8 gap-1', !somAtivo && 'text-muted-foreground')}
              title={somAtivo ? 'Desativar som' : 'Ativar som'}
            >
              {somAtivo ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span className="sr-only md:not-sr-only text-xs">{somAtivo ? 'Som on' : 'Som off'}</span>
            </Button>
            <Button variant="outline" size="sm" onClick={loadPedidos} disabled={loading} className="h-8">
              <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
              <span className="sr-only md:not-sr-only ml-1">Atualizar</span>
            </Button>
          </div>
        </div>

        {/* Kanban board — coluna única no mobile, 3 colunas no desktop */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {colunas.map(coluna => {
            const pedidosColuna = pedidos.filter(p => p.status === coluna.key);
            return (
              <div key={coluna.key} className="space-y-3">
                {/* Cabeçalho da coluna */}
                <div className={cn(
                  'flex items-center justify-between px-3 py-2.5 rounded-lg border-l-4 bg-card shadow-sm',
                  coluna.color
                )}>
                  <span className="text-sm font-semibold text-foreground">{coluna.label}</span>
                  <Badge variant="secondary" className="text-xs">{pedidosColuna.length}</Badge>
                </div>

                {pedidosColuna.length === 0 ? (
                  <div className="text-center py-6 text-muted-foreground animate-fade-in">
                    <ChefHat className="w-7 h-7 mx-auto mb-2 opacity-40" />
                    <p className="text-xs">Nenhum pedido</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {pedidosColuna.map((pedido, idx) => {
                      const tempo = Math.floor((Date.now() - new Date(pedido.created_at).getTime()) / 60000);
                      return (
                        <Card
                          key={pedido.id}
                          className={cn('shadow-card h-full card-lift animate-fade-in-up')}
                          style={{ animationDelay: `${idx * 80}ms` }}
                        >
                          <CardHeader className="pb-2 pt-3 px-3">
                            <div className="flex items-center justify-between gap-1 min-w-0">
                              <CardTitle className="text-sm text-balance flex-1 min-w-0 truncate">
                                {pedido.mesa ? `Mesa ${(pedido.mesa as any).numero}` : 'Sem mesa'} — #{pedido.numero}
                              </CardTitle>
                              <span className={cn(
                                'text-xs px-1.5 py-0.5 rounded font-medium shrink-0',
                                tempo > 15
                                  ? 'bg-destructive/15 text-destructive'
                                  : 'bg-muted text-muted-foreground'
                              )}>
                                {tempo}min
                              </span>
                            </div>
                          </CardHeader>
                          <CardContent className="px-3 pb-3 space-y-2">
                            {/* Itens do pedido */}
                            <div className="space-y-1">
                              {(pedido.itens ?? []).map(item => (
                                <div key={item.id} className="flex items-start gap-1.5 text-xs min-w-0">
                                  <span className="font-semibold text-primary shrink-0">{item.quantidade}x</span>
                                  <span className="text-foreground break-words">
                                    {(item as any).produto?.nome ?? item.produto_id}
                                  </span>
                                  {item.observacao && (
                                    <span className="text-muted-foreground italic ml-1 shrink-0">
                                      ({item.observacao})
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                            {pedido.observacao && (
                              <p className="text-xs text-muted-foreground italic border-t border-border pt-1 break-words">
                                Obs: {pedido.observacao}
                              </p>
                            )}
                            {/* Botões de ação — touch-friendly ≥48px */}
                            <div className="pt-1">
                              {coluna.key === 'enviado_cozinha' && (
                                <Button
                                  size="sm"
                                  className="w-full min-h-[48px] text-sm bg-info text-info-foreground hover:bg-info/90"
                                  onClick={() => atualizarStatus(pedido, 'em_preparo')}
                                >
                                  <Loader2 className="w-4 h-4 mr-1.5" />
                                  Iniciar Preparo
                                </Button>
                              )}
                              {coluna.key === 'em_preparo' && (
                                <Button
                                  size="sm"
                                  className="w-full min-h-[48px] text-sm bg-success text-success-foreground hover:bg-success/90"
                                  onClick={() => atualizarStatus(pedido, 'pronto')}
                                >
                                  <CheckCircle className="w-4 h-4 mr-1.5" />
                                  Marcar Pronto
                                </Button>
                              )}
                              {coluna.key === 'pronto' && (
                                <div className="flex items-center justify-center gap-1.5 min-h-[48px] bg-success/10 rounded-lg border border-success/30">
                                  <CheckCircle className="w-4 h-4 text-success" />
                                  <span className="text-xs font-medium text-success">Aguardando retirada</span>
                                </div>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </MainLayout>
  );
};

export default CozinhaPage;
