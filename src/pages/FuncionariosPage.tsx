import React, { useEffect, useState } from 'react';
import { supabase } from '@/db/supabase';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import type { Funcionario } from '@/types/types';
import {
  Users, Plus, Pencil, Trash2, Search, Loader2, Save, X,
} from 'lucide-react';

const CARGOS = [
  'Gerente',
  'Atendente',
  'Caixa',
  'Cozinheiro',
  'Lava-Jato',
  'Entregador',
  'Outro',
];

const emptyForm = {
  nome: '',
  cargo: 'Atendente',
  telefone: '',
  email: '',
  ativo: true,
};

const FuncionariosPage: React.FC = () => {
  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([]);
  const [filtered, setFiltered] = useState<Funcionario[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Funcionario | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => { loadFuncionarios(); }, []);

  useEffect(() => {
    const q = search.toLowerCase();
    setFiltered(funcionarios.filter(f =>
      f.nome.toLowerCase().includes(q) ||
      f.cargo.toLowerCase().includes(q) ||
      (f.telefone ?? '').toLowerCase().includes(q)
    ));
  }, [search, funcionarios]);

  const loadFuncionarios = async () => {
    setLoading(true);
    const { data } = await supabase.from('funcionarios').select('*').order('nome');
    setFuncionarios(Array.isArray(data) ? data as Funcionario[] : []);
    setLoading(false);
  };

  const openCreate = () => { setEditing(null); setForm(emptyForm); setDialogOpen(true); };
  const openEdit = (f: Funcionario) => {
    setEditing(f);
    setForm({
      nome: f.nome,
      cargo: f.cargo,
      telefone: f.telefone ?? '',
      email: f.email ?? '',
      ativo: f.ativo,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.nome.trim()) { toast.error('Nome é obrigatório'); return; }
    setLoading(true);
    const payload = {
      nome: form.nome.trim(),
      cargo: form.cargo,
      telefone: form.telefone.trim() || null,
      email: form.email.trim() || null,
      ativo: form.ativo,
    };
    if (editing) {
      await supabase.from('funcionarios').update(payload).eq('id', editing.id);
      toast.success('Funcionário atualizado!');
    } else {
      await supabase.from('funcionarios').insert(payload);
      toast.success('Funcionário cadastrado!');
    }
    setDialogOpen(false);
    await loadFuncionarios();
    setLoading(false);
  };

  const handleDelete = async (id: string) => {
    await supabase.from('funcionarios').delete().eq('id', id);
    setDeleteId(null);
    toast.info('Funcionário removido');
    await loadFuncionarios();
  };

  return (
    <MainLayout>
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              Funcionários
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">Cadastro da equipe e controle de acesso</p>
          </div>
          <Button size="sm" onClick={openCreate}>
            <Plus className="w-4 h-4 mr-1" /> Novo
          </Button>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Buscar funcionário..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 h-9 text-xs"
          />
        </div>

        <Card className="shadow-card">
          <CardContent className="p-0">
            {loading && funcionarios.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">Carregando...</div>
            ) : filtered.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">
                {search ? 'Nenhum resultado' : 'Nenhum funcionário cadastrado'}
              </div>
            ) : (
              <div className="divide-y divide-border">
                {filtered.map(f => (
                  <div key={f.id} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold shrink-0">
                      {f.nome.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{f.nome}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge variant="outline" className="text-xs h-4 px-1.5">{f.cargo}</Badge>
                        <span className={cn('text-xs', f.ativo ? 'text-success' : 'text-muted-foreground')}>
                          {f.ativo ? 'Ativo' : 'Inativo'}
                        </span>
                      </div>
                      {f.telefone && <p className="text-xs text-muted-foreground mt-0.5">{f.telefone}</p>}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(f)}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteId(f.id)}>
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
          <DialogHeader>
            <DialogTitle className="text-sm">
              {editing ? 'Editar Funcionário' : 'Novo Funcionário'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Nome *</Label>
              <Input value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} placeholder="Nome completo" className="h-9 text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Cargo</Label>
              <select
                value={form.cargo}
                onChange={e => setForm(f => ({ ...f, cargo: e.target.value }))}
                className="w-full h-9 text-xs rounded-md border border-input bg-background px-3"
              >
                {CARGOS.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Telefone</Label>
                <Input value={form.telefone} onChange={e => setForm(f => ({ ...f, telefone: e.target.value }))} placeholder="(00) 00000-0000" className="h-9 text-xs" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Email</Label>
                <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="email" className="h-9 text-xs" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch id="ativo-func" checked={form.ativo} onCheckedChange={v => setForm(f => ({ ...f, ativo: v }))} />
              <Label htmlFor="ativo-func" className="text-xs font-normal cursor-pointer">Ativo</Label>
            </div>
            <div className="flex gap-2 pt-1">
              <Button variant="outline" className="flex-1" onClick={() => setDialogOpen(false)}>
                <X className="w-4 h-4 mr-1" /> Cancelar
              </Button>
              <Button className="flex-1" disabled={loading || !form.nome.trim()} onClick={handleSave}>
                {loading ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Save className="w-4 h-4 mr-1" />}
                Salvar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm text-destructive">Remover funcionário?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Esta ação não pode ser desfeita.</p>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setDeleteId(null)}>Cancelar</Button>
            <Button variant="destructive" className="flex-1" onClick={() => deleteId && handleDelete(deleteId)}>
              <Trash2 className="w-4 h-4 mr-1" /> Remover
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
};

export default FuncionariosPage;
