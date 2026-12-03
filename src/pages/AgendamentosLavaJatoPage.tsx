import React, { useEffect, useState } from 'react';
import { supabase } from '@/db/supabase';
import { GoogleSyncButton } from '@/components/calendar/GoogleSyncButton';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import type { AgendamentoLavaJato, Cliente } from '@/types/types';
import {
  Calendar, Plus, Trash2, Search, Loader2, Save, X, Clock, Car,
} from 'lucide-react';

const STATUS_LABELS: Record<string, string> = {
  confirmado: 'Confirmado',
  cancelado: 'Cancelado',
  concluido: 'Concluído',
};

const SERVICOS_OPTS = ['Lavagem simples', 'Lavagem completa', 'Polimento', 'Cristalização', 'Higienização interna', 'Motor a vapor'];

const emptyForm = {
  placa: '',
  modelo: '',
  clienteId: '',
  clienteNome: '',
  clienteTelefone: '',
  data: '',
  hora: '',
  servicos: [] as string[],
  observacao: '',
};

const AgendamentosLavaJatoPage: React.FC = () => {
  const [agendamentos, setAgendamentos] = useState<AgendamentoLavaJato[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const [a, c] = await Promise.all([
      supabase.from('agendamentos_lavajato').select('*').order('data_hora', { ascending: false }),
      supabase.from('clientes').select('*').order('nome'),
    ]);
    setAgendamentos(Array.isArray(a.data) ? a.data as AgendamentoLavaJato[] : []);
    setClientes(Array.isArray(c.data) ? c.data as Cliente[] : []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = agendamentos.filter(r => {
    const q = search.toLowerCase();
    return (r.cliente_nome ?? '').toLowerCase().includes(q) ||
           r.veiculo_placa.toLowerCase().includes(q) ||
           r.status.toLowerCase().includes(q);
  });

  const handleSave = async () => {
    if (!form.placa || !form.data || !form.hora) {
      toast.error('Preencha placa, data e hora'); return;
    }
    const cliente = clientes.find(c => c.id === form.clienteId);
    const dataHora = new Date(`${form.data}T${form.hora}`).toISOString();
    const payload = {
      veiculo_placa: form.placa.trim().toUpperCase(),
      veiculo_modelo: form.modelo.trim() || null,
      cliente_id: form.clienteId || null,
      cliente_nome: cliente?.nome || form.clienteNome || 'Não informado',
      cliente_telefone: cliente?.telefone || form.clienteTelefone || null,
      data_hora: dataHora,
      servicos: form.servicos.length ? form.servicos : ['Lavagem simples'],
      observacao: form.observacao.trim() || null,
      status: 'confirmado',
    };
    const { error } = await supabase.from('agendamentos_lavajato').insert(payload);
    if (error) { toast.error('Erro ao criar agendamento'); return; }
    toast.success('Agendamento criado!');
    setDialogOpen(false);
    setForm(emptyForm);
    await load();
  };

  const handleCancel = async (id: string) => {
    await supabase.from('agendamentos_lavajato').update({ status: 'cancelado' }).eq('id', id);
    toast.info('Agendamento cancelado');
    await load();
  };

  const handleDelete = async (id: string) => {
    await supabase.from('agendamentos_lavajato').delete().eq('id', id);
    setDeleteId(null);
    toast.info('Agendamento removido');
    await load();
  };

  const openCreate = () => { setForm(emptyForm); setDialogOpen(true); };

  const toggleServico = (s: string) => {
    setForm(f => ({ ...f, servicos: f.servicos.includes(s) ? f.servicos.filter(x => x !== s) : [...f.servicos, s] }));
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
              Agendamentos Lava-Jato
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">Agendamento de serviços de lava-jato</p>
          </div>
          <Button size="sm" onClick={openCreate}><Plus className="w-4 h-4 mr-1" /> Novo</Button>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Buscar agendamento..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-9 text-xs" />
        </div>
        <Card className="shadow-card">
          <CardContent className="p-0">
            {loading && agendamentos.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">Carregando...</div>
            ) : filtered.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">{search ? 'Nenhum resultado' : 'Nenhum agendamento'}</div>
            ) : (
              <div className="divide-y divide-border">
                {filtered.map(r => (
                  <div key={r.id} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
                      <Car className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{r.veiculo_placa} {r.veiculo_modelo}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge variant="outline" className={cn('text-xs h-4 px-1.5',
                          r.status === 'confirmado' ? 'border-primary/50 text-primary' :
                          r.status === 'cancelado' ? 'border-destructive/50 text-destructive' :
                          'border-muted-foreground/50 text-muted-foreground'
                        )}>
                          {STATUS_LABELS[r.status] ?? r.status}
                        </Badge>
                        <span className="text-xs text-muted-foreground">{formatData(r.data_hora)}</span>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{r.servicos.join(', ')}</p>
                      {r.observacao && <p className="text-xs text-muted-foreground truncate">{r.observacao}</p>}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <GoogleSyncButton
                        tabela="agendamentos_lavajato"
                        registroId={r.id}
                        eventId={r.google_event_id ?? null}
                        titulo={`Lava-Jato — ${r.veiculo_placa}`}
                        descricao={`${r.veiculo_modelo ?? 'Veículo'} · ${r.servicos.join(', ')}${r.observacao ? ` · ${r.observacao}` : ''}`}
                        local="Lava-Jato"
                        inicioISO={r.data_hora}
                        fimISO={new Date(new Date(r.data_hora).getTime() + 60 * 60 * 1000).toISOString()}
                        onChange={(eventId) =>
                          setAgendamentos((prev) =>
                            prev.map((item) => (item.id === r.id ? { ...item, google_event_id: eventId } : item))
                          )
                        }
                      />
                      {r.status === 'confirmado' && (
                        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => handleCancel(r.id)}>Cancelar</Button>
                      )}
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteId(r.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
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
          <DialogHeader><DialogTitle className="text-sm">Novo Agendamento</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Placa *</Label>
                <Input value={form.placa} onChange={e => setForm(f => ({ ...f, placa: e.target.value }))} placeholder="ABC-1234" className="h-9 text-xs" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Modelo</Label>
                <Input value={form.modelo} onChange={e => setForm(f => ({ ...f, modelo: e.target.value }))} placeholder="Modelo" className="h-9 text-xs" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Cliente</Label>
              <select value={form.clienteId} onChange={e => {
                const cid = e.target.value;
                setForm(f => ({ ...f, clienteId: cid, clienteNome: clientes.find(c => c.id === cid)?.nome ?? '', clienteTelefone: clientes.find(c => c.id === cid)?.telefone ?? '' }));
              }} className="w-full h-9 text-xs rounded-md border border-input bg-background px-3">
                <option value="">Não informado</option>
                {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5"><Label className="text-xs">Data *</Label><Input type="date" value={form.data} onChange={e => setForm(f => ({ ...f, data: e.target.value }))} className="h-9 text-xs" /></div>
              <div className="space-y-1.5"><Label className="text-xs">Hora *</Label><Input type="time" value={form.hora} onChange={e => setForm(f => ({ ...f, hora: e.target.value }))} className="h-9 text-xs" /></div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Serviços</Label>
              <div className="flex flex-wrap gap-1.5">
                {SERVICOS_OPTS.map(s => (
                  <button key={s} onClick={() => toggleServico(s)} className={cn('text-xs px-2 py-1 rounded-md border transition-colors',
                    form.servicos.includes(s) ? 'bg-primary text-primary-foreground border-primary' : 'bg-background border-input hover:bg-muted'
                  )}>{s}</button>
                ))}
              </div>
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
          <DialogHeader><DialogTitle className="text-sm text-destructive">Remover agendamento?</DialogTitle></DialogHeader>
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

export default AgendamentosLavaJatoPage;
