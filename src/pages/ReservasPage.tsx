import React, { useEffect, useState } from 'react';
import { supabase } from '@/db/supabase';
import { GoogleSyncButton } from '@/components/calendar/GoogleSyncButton';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import type { ReservaMesa, Mesa, Cliente } from '@/types/types';
import {
  Calendar, Plus, Trash2, Search, Loader2, Save, X, Clock,
} from 'lucide-react';

const STATUS_LABELS: Record<string, string> = {
  confirmada: 'Confirmada',
  cancelada: 'Cancelada',
  concluida: 'Concluída',
};

const emptyForm = {
  mesaId: '',
  clienteId: '',
  clienteNome: '',
  data: '',
  hora: '',
  pessoas: '2',
  observacao: '',
};

const ReservasPage: React.FC = () => {
  const [reservas, setReservas] = useState<ReservaMesa[]>([]);
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const [r, m, c] = await Promise.all([
      supabase.from('reservas_mesa').select('*').order('data_hora', { ascending: false }),
      supabase.from('mesas').select('*').order('numero'),
      supabase.from('clientes').select('*').order('nome'),
    ]);
    setReservas(Array.isArray(r.data) ? r.data as ReservaMesa[] : []);
    setMesas(Array.isArray(m.data) ? m.data as Mesa[] : []);
    setClientes(Array.isArray(c.data) ? c.data as Cliente[] : []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = reservas.filter(r => {
    const q = search.toLowerCase();
    return (r.cliente_nome ?? '').toLowerCase().includes(q) ||
           r.status.toLowerCase().includes(q);
  });

  const handleSave = async () => {
    if (!form.mesaId || !form.data || !form.hora) {
      toast.error('Preencha mesa, data e hora'); return;
    }
    const cliente = clientes.find(c => c.id === form.clienteId);
    const dataHora = new Date(`${form.data}T${form.hora}`).toISOString();
    const payload = {
      mesa_id: form.mesaId,
      cliente_id: form.clienteId || null,
      cliente_nome: cliente?.nome || form.clienteNome || 'Não informado',
      data_hora: dataHora,
      pessoas: parseInt(form.pessoas) || 2,
      observacao: form.observacao.trim() || null,
      status: 'confirmada',
    };
    const { error } = await supabase.from('reservas_mesa').insert(payload);
    if (error) { toast.error('Erro ao criar reserva'); return; }
    toast.success('Reserva criada!');
    setDialogOpen(false);
    setForm(emptyForm);
    await load();
  };

  const handleCancel = async (id: string) => {
    await supabase.from('reservas_mesa').update({ status: 'cancelada' }).eq('id', id);
    toast.info('Reserva cancelada');
    await load();
  };

  const handleDelete = async (id: string) => {
    await supabase.from('reservas_mesa').delete().eq('id', id);
    setDeleteId(null);
    toast.info('Reserva removida');
    await load();
  };

  const openCreate = () => {
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const formatData = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <MainLayout>
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary" />
              Reservas de Mesa
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">Agendamento de mesas para clientes</p>
          </div>
          <Button size="sm" onClick={openCreate}>
            <Plus className="w-4 h-4 mr-1" /> Nova
          </Button>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Buscar reserva..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-9 text-xs" />
        </div>

        <Card className="shadow-card">
          <CardContent className="p-0">
            {loading && reservas.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">Carregando...</div>
            ) : filtered.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">
                {search ? 'Nenhum resultado' : 'Nenhuma reserva'}
              </div>
            ) : (
              <div className="divide-y divide-border">
                {filtered.map(r => (
                  <div key={r.id} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{r.cliente_nome}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge variant="outline" className={cn('text-xs h-4 px-1.5',
                          r.status === 'confirmada' ? 'border-primary/50 text-primary' :
                          r.status === 'cancelada' ? 'border-destructive/50 text-destructive' :
                          'border-muted-foreground/50 text-muted-foreground'
                        )}>
                          {STATUS_LABELS[r.status] ?? r.status}
                        </Badge>
                        <span className="text-xs text-muted-foreground">{formatData(r.data_hora)}</span>
                        <span className="text-xs text-muted-foreground">· {r.pessoas} pessoas</span>
                      </div>
                      {r.observacao && <p className="text-xs text-muted-foreground mt-0.5 truncate">{r.observacao}</p>}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <GoogleSyncButton
                        tabela="reservas_mesa"
                        registroId={r.id}
                        eventId={r.google_event_id ?? null}
                        titulo={`Reserva de mesa — ${r.cliente_nome ?? 'Cliente'}`}
                        descricao={`Reserva para ${r.pessoas} pessoas${r.observacao ? ` · ${r.observacao}` : ''}`}
                        local="Lanchonete"
                        inicioISO={r.data_hora}
                        fimISO={new Date(new Date(r.data_hora).getTime() + 90 * 60 * 1000).toISOString()}
                        onChange={(eventId) =>
                          setReservas((prev) =>
                            prev.map((item) => (item.id === r.id ? { ...item, google_event_id: eventId } : item))
                          )
                        }
                      />
                      {r.status === 'confirmada' && (
                        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => handleCancel(r.id)}>
                          Cancelar
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteId(r.id)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm">
          <DialogHeader><DialogTitle className="text-sm">Nova Reserva</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Mesa *</Label>
              <select value={form.mesaId} onChange={e => setForm(f => ({ ...f, mesaId: e.target.value }))}
                className="w-full h-9 text-xs rounded-md border border-input bg-background px-3">
                <option value="">Selecionar...</option>
                {mesas.map(m => <option key={m.id} value={m.id}>Mesa {m.numero}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Cliente</Label>
              <select value={form.clienteId} onChange={e => {
                const cid = e.target.value;
                setForm(f => ({ ...f, clienteId: cid, clienteNome: clientes.find(c => c.id === cid)?.nome ?? '' }));
              }} className="w-full h-9 text-xs rounded-md border border-input bg-background px-3">
                <option value="">Não informado</option>
                {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Data *</Label>
                <Input type="date" value={form.data} onChange={e => setForm(f => ({ ...f, data: e.target.value }))} className="h-9 text-xs" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Hora *</Label>
                <Input type="time" value={form.hora} onChange={e => setForm(f => ({ ...f, hora: e.target.value }))} className="h-9 text-xs" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Pessoas</Label>
              <Input type="number" min="1" value={form.pessoas} onChange={e => setForm(f => ({ ...f, pessoas: e.target.value }))} className="h-9 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Observação</Label>
              <Input value={form.observacao} onChange={e => setForm(f => ({ ...f, observacao: e.target.value }))} placeholder="Observação opcional" className="h-9 text-xs" />
            </div>
            <div className="flex gap-2 pt-1">
              <Button variant="outline" className="flex-1" onClick={() => setDialogOpen(false)}><X className="w-4 h-4 mr-1" /> Cancelar</Button>
              <Button className="flex-1" disabled={loading} onClick={handleSave}>
                {loading ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Save className="w-4 h-4 mr-1" />} Salvar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete */}
      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm">
          <DialogHeader><DialogTitle className="text-sm text-destructive">Remover reserva?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Esta ação não pode ser desfeita.</p>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setDeleteId(null)}>Cancelar</Button>
            <Button variant="destructive" className="flex-1" onClick={() => deleteId && handleDelete(deleteId)}><Trash2 className="w-4 h-4 mr-1" /> Remover</Button>
          </div>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
};

export default ReservasPage;
