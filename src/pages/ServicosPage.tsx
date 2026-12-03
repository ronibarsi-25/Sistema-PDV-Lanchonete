import React, { useEffect, useState } from 'react';
import { supabase } from '@/db/supabase';
import MainLayout from '@/components/layouts/MainLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import type { Servico, TipoServico } from '@/types/types';
import { Plus, Pencil, Trash2, Search, Wrench, TrendingUp, TrendingDown, Clock } from 'lucide-react';

const tipoLabels: Record<TipoServico, string> = {
  lavagem_simples: 'Lavagem Simples',
  lavagem_completa: 'Lavagem Completa',
  polimento: 'Polimento',
  higienizacao: 'Higienização',
  outro: 'Outro',
};

const emptyForm = {
  nome: '',
  descricao: '',
  tipo: 'outro' as TipoServico,
  custo: '',
  preco_venda: '',
  duracao_estimada_min: '30',
  ativo: true,
};

const ServicosPage: React.FC = () => {
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [filtered, setFiltered] = useState<Servico[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Servico | null>(null);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => { loadServicos(); }, []);

  useEffect(() => {
    const q = search.toLowerCase();
    setFiltered(servicos.filter(s =>
      s.nome.toLowerCase().includes(q) || tipoLabels[s.tipo].toLowerCase().includes(q)
    ));
  }, [search, servicos]);

  const loadServicos = async () => {
    setLoading(true);
    const { data } = await supabase.from('servicos').select('*').order('nome');
    setServicos(Array.isArray(data) ? data : []);
    setLoading(false);
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (s: Servico) => {
    setEditing(s);
    setForm({
      nome: s.nome,
      descricao: s.descricao ?? '',
      tipo: s.tipo,
      custo: String(s.custo),
      preco_venda: String(s.preco_venda),
      duracao_estimada_min: String(s.duracao_estimada_min ?? 30),
      ativo: s.ativo,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.nome.trim()) { toast.error('Nome é obrigatório.'); return; }
    const custo = parseFloat(form.custo);
    const preco = parseFloat(form.preco_venda);
    if (isNaN(custo) || custo < 0) { toast.error('Custo inválido.'); return; }
    if (isNaN(preco) || preco <= 0) { toast.error('Preço de venda inválido.'); return; }

    setLoading(true);
    try {
      const payload = {
        nome: form.nome.trim(),
        descricao: form.descricao || null,
        tipo: form.tipo,
        custo,
        preco_venda: preco,
        duracao_estimada_min: parseInt(form.duracao_estimada_min) || 30,
        ativo: form.ativo,
      };
      if (editing) {
        await supabase.from('servicos').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', editing.id);
        toast.success('Serviço atualizado!');
      } else {
        await supabase.from('servicos').insert(payload);
        toast.success('Serviço criado!');
      }
      setDialogOpen(false);
      await loadServicos();
    } catch (err: any) {
      toast.error('Erro: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    const { error } = await supabase.from('servicos').delete().eq('id', deleteId);
    if (error) {
      toast.error('Não é possível excluir: serviço em uso.');
    } else {
      toast.success('Serviço excluído.');
      await loadServicos();
    }
    setDeleteId(null);
  };

  const margem = () => {
    const c = parseFloat(form.custo);
    const p = parseFloat(form.preco_venda);
    if (!isNaN(c) && !isNaN(p) && p > 0) return (((p - c) / p) * 100).toFixed(1);
    return null;
  };

  return (
    <MainLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-balance">Serviços</h2>
            <p className="text-sm text-muted-foreground">{servicos.length} serviço{servicos.length !== 1 ? 's' : ''} cadastrado{servicos.length !== 1 ? 's' : ''}</p>
          </div>
          <Button size="sm" className="bg-lavajato text-lavajato-foreground hover:bg-lavajato/90" onClick={openCreate}>
            <Plus className="w-4 h-4 mr-1" /> Novo Serviço
          </Button>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome ou tipo..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <Wrench className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="font-medium">Nenhum serviço encontrado</p>
            <Button size="sm" variant="outline" className="mt-3" onClick={openCreate}>
              <Plus className="w-4 h-4 mr-1" /> Adicionar serviço
            </Button>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-max text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left px-3 py-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground whitespace-nowrap">Serviço</th>
                  <th className="text-left px-3 py-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground whitespace-nowrap">Tipo</th>
                  <th className="text-center px-3 py-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground whitespace-nowrap">Duração</th>
                  <th className="text-right px-3 py-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground whitespace-nowrap">Custo</th>
                  <th className="text-right px-3 py-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground whitespace-nowrap">Preço</th>
                  <th className="text-right px-3 py-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground whitespace-nowrap">Margem</th>
                  <th className="text-center px-3 py-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground whitespace-nowrap">Status</th>
                  <th className="text-right px-3 py-3 whitespace-nowrap"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(s => (
                  <tr key={s.id} className="border-b border-border hover:bg-muted/30 transition-colors">
                    <td className="px-3 py-3 whitespace-nowrap">
                      <p className="font-medium text-foreground">{s.nome}</p>
                      {s.descricao && <p className="text-xs text-muted-foreground line-clamp-1">{s.descricao}</p>}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <Badge variant="secondary" className="text-xs">{tipoLabels[s.tipo]}</Badge>
                    </td>
                    <td className="px-3 py-3 text-center whitespace-nowrap">
                      <span className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
                        <Clock className="w-3 h-3" />
                        {s.duracao_estimada_min}min
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap text-muted-foreground">R$ {s.custo.toFixed(2)}</td>
                    <td className="px-3 py-3 text-right whitespace-nowrap font-semibold">R$ {s.preco_venda.toFixed(2)}</td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <span className={cn(
                        'text-xs font-semibold flex items-center justify-end gap-0.5',
                        s.margem_lucro >= 30 ? 'text-success' : s.margem_lucro >= 15 ? 'text-warning' : 'text-destructive'
                      )}>
                        {s.margem_lucro >= 30 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                        {s.margem_lucro.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center whitespace-nowrap">
                      <Badge variant={s.ativo ? 'default' : 'secondary'} className={cn('text-xs', s.ativo ? 'bg-success text-success-foreground' : '')}>
                        {s.ativo ? 'Ativo' : 'Inativo'}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(s)}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:bg-destructive/10" onClick={() => setDeleteId(s.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-balance">{editing ? 'Editar Serviço' : 'Novo Serviço'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-sm font-normal">Nome *</Label>
              <Input value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} placeholder="Nome do serviço" className="h-9" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm font-normal">Descrição</Label>
              <Textarea value={form.descricao} onChange={e => setForm(f => ({ ...f, descricao: e.target.value }))} rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label className="text-sm font-normal">Tipo</Label>
                <Select value={form.tipo} onValueChange={v => setForm(f => ({ ...f, tipo: v as TipoServico }))}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(tipoLabels).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm font-normal">Duração estimada (min)</Label>
                <Input type="number" min="1" value={form.duracao_estimada_min} onChange={e => setForm(f => ({ ...f, duracao_estimada_min: e.target.value }))} className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm font-normal">Custo (R$) *</Label>
                <Input type="number" step="0.01" min="0" value={form.custo} onChange={e => setForm(f => ({ ...f, custo: e.target.value }))} placeholder="0,00" className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm font-normal">Preço de Venda (R$) *</Label>
                <Input type="number" step="0.01" min="0" value={form.preco_venda} onChange={e => setForm(f => ({ ...f, preco_venda: e.target.value }))} placeholder="0,00" className="h-9" />
              </div>
            </div>
            {margem() !== null && (
              <div className={cn(
                'flex items-center gap-2 p-2 rounded-lg text-sm font-medium',
                parseFloat(margem()!) >= 30 ? 'bg-success/10 text-success' : parseFloat(margem()!) >= 15 ? 'bg-warning/10 text-warning' : 'bg-destructive/10 text-destructive'
              )}>
                <TrendingUp className="w-4 h-4" />
                Margem de lucro: {margem()}%
              </div>
            )}
            <div className="flex items-center gap-2">
              <Switch id="ativo" checked={form.ativo} onCheckedChange={v => setForm(f => ({ ...f, ativo: v }))} />
              <Label htmlFor="ativo" className="text-sm font-normal cursor-pointer">Serviço ativo</Label>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={loading} className="bg-lavajato text-lavajato-foreground hover:bg-lavajato/90">
              {loading ? 'Salvando...' : editing ? 'Atualizar' : 'Criar Serviço'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={open => !open && setDeleteId(null)}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir serviço?</AlertDialogTitle>
            <AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MainLayout>
  );
};

export default ServicosPage;
