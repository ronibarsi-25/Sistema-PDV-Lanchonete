import React, { useEffect, useState } from 'react';
import { supabase } from '@/db/supabase';
import MainLayout from '@/components/layouts/MainLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import type { Produto, CategoriaProduto } from '@/types/types';
import { Plus, Pencil, Trash2, Search, Package, TrendingUp, TrendingDown } from 'lucide-react';

const categoriaLabels: Record<CategoriaProduto, string> = {
  lanche: 'Lanche',
  bebida: 'Bebida',
  sobremesa: 'Sobremesa',
  porcao: 'Porção',
  combo: 'Combo',
  outro: 'Outro',
};

const emptyForm = {
  nome: '',
  descricao: '',
  categoria: 'outro' as CategoriaProduto,
  custo: '',
  preco_venda: '',
  estoque: '0',
  ativo: true,
};

const ProdutosPage: React.FC = () => {
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [filtered, setFiltered] = useState<Produto[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Produto | null>(null);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => { loadProdutos(); }, []);

  useEffect(() => {
    const q = search.toLowerCase();
    setFiltered(
      produtos.filter(p =>
        p.nome.toLowerCase().includes(q) ||
        categoriaLabels[p.categoria].toLowerCase().includes(q)
      )
    );
  }, [search, produtos]);

  const loadProdutos = async () => {
    setLoading(true);
    const { data } = await supabase.from('produtos').select('*').order('categoria').order('nome');
    setProdutos(Array.isArray(data) ? data : []);
    setLoading(false);
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (produto: Produto) => {
    setEditing(produto);
    setForm({
      nome: produto.nome,
      descricao: produto.descricao ?? '',
      categoria: produto.categoria,
      custo: String(produto.custo),
      preco_venda: String(produto.preco_venda),
      estoque: String(produto.estoque ?? 0),
      ativo: produto.ativo,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.nome.trim()) { toast.error('Nome é obrigatório.'); return; }
    const custo = parseFloat(form.custo);
    const preco = parseFloat(form.preco_venda);
    const estoqueNum = parseFloat(form.estoque);
    if (isNaN(custo) || custo < 0) { toast.error('Custo inválido.'); return; }
    if (isNaN(preco) || preco <= 0) { toast.error('Preço de venda inválido.'); return; }
    if (isNaN(estoqueNum) || estoqueNum < 0) { toast.error('Estoque inválido.'); return; }

    setLoading(true);
    try {
      const payload = {
        nome: form.nome.trim(),
        descricao: form.descricao || null,
        categoria: form.categoria,
        custo,
        preco_venda: preco,
        estoque: estoqueNum,
        ativo: form.ativo,
      };
      if (editing) {
        await supabase.from('produtos').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', editing.id);
        toast.success('Produto atualizado!');
      } else {
        await supabase.from('produtos').insert(payload);
        toast.success('Produto criado!');
      }
      setDialogOpen(false);
      await loadProdutos();
    } catch (err: any) {
      toast.error('Erro: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    const { error } = await supabase.from('produtos').delete().eq('id', deleteId);
    if (error) {
      toast.error('Não é possível excluir: produto em uso em comandas.');
    } else {
      toast.success('Produto excluído.');
      await loadProdutos();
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
            <h2 className="text-lg font-bold text-balance">Produtos</h2>
            <p className="text-sm text-muted-foreground">{produtos.length} produto{produtos.length !== 1 ? 's' : ''} cadastrado{produtos.length !== 1 ? 's' : ''}</p>
          </div>
          <Button size="sm" onClick={openCreate}>
            <Plus className="w-4 h-4 mr-1" /> Novo Produto
          </Button>
        </div>

        {/* Busca */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome ou categoria..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>

        {/* Lista */}
        {filtered.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <Package className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="font-medium">Nenhum produto encontrado</p>
            <Button size="sm" variant="outline" className="mt-3" onClick={openCreate}>
              <Plus className="w-4 h-4 mr-1" /> Adicionar produto
            </Button>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-max text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left px-3 py-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground whitespace-nowrap">Produto</th>
                  <th className="text-left px-3 py-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground whitespace-nowrap">Categoria</th>
                  <th className="text-right px-3 py-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground whitespace-nowrap">Custo</th>
                  <th className="text-right px-3 py-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground whitespace-nowrap">Preço</th>
                  <th className="text-right px-3 py-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground whitespace-nowrap">Margem</th>
                  <th className="text-right px-3 py-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground whitespace-nowrap">Estoque</th>
                  <th className="text-center px-3 py-3 font-semibold text-xs uppercase tracking-wide text-muted-foreground whitespace-nowrap">Status</th>
                  <th className="text-right px-3 py-3 whitespace-nowrap"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(produto => (
                  <tr key={produto.id} className="border-b border-border hover:bg-muted/30 transition-colors">
                    <td className="px-3 py-3 whitespace-nowrap">
                      <p className="font-medium text-foreground">{produto.nome}</p>
                      {produto.descricao && (
                        <p className="text-xs text-muted-foreground line-clamp-1">{produto.descricao}</p>
                      )}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <Badge variant="secondary" className="text-xs">{categoriaLabels[produto.categoria]}</Badge>
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap text-muted-foreground">R$ {produto.custo.toFixed(2)}</td>
                    <td className="px-3 py-3 text-right whitespace-nowrap font-semibold">R$ {produto.preco_venda.toFixed(2)}</td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <span className={cn(
                        'text-xs font-semibold flex items-center justify-end gap-0.5',
                        produto.margem_lucro >= 30 ? 'text-success' : produto.margem_lucro >= 15 ? 'text-warning' : 'text-destructive'
                      )}>
                        {produto.margem_lucro >= 30 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                        {produto.margem_lucro.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <span className={cn(
                        'text-xs font-semibold',
                        (produto.estoque ?? 0) <= 0 ? 'text-destructive' : (produto.estoque ?? 0) <= 5 ? 'text-warning' : 'text-foreground'
                      )}>
                        {(produto.estoque ?? 0).toFixed(0)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center whitespace-nowrap">
                      <Badge variant={produto.ativo ? 'default' : 'secondary'} className={cn('text-xs', produto.ativo ? 'bg-success text-success-foreground' : '')}>
                        {produto.ativo ? 'Ativo' : 'Inativo'}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(produto)}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:bg-destructive/10" onClick={() => setDeleteId(produto.id)}>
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

      {/* Dialog Criar/Editar */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-balance">{editing ? 'Editar Produto' : 'Novo Produto'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-sm font-normal">Nome *</Label>
              <Input value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} placeholder="Nome do produto" className="h-9" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm font-normal">Descrição</Label>
              <Textarea value={form.descricao} onChange={e => setForm(f => ({ ...f, descricao: e.target.value }))} placeholder="Descrição opcional" rows={2} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm font-normal">Categoria</Label>
              <Select value={form.categoria} onValueChange={v => setForm(f => ({ ...f, categoria: v as CategoriaProduto }))}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(categoriaLabels).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label className="text-sm font-normal">Custo (R$) *</Label>
                <Input type="number" step="0.01" min="0" value={form.custo} onChange={e => setForm(f => ({ ...f, custo: e.target.value }))} placeholder="0,00" className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm font-normal">Preço de Venda (R$) *</Label>
                <Input type="number" step="0.01" min="0" value={form.preco_venda} onChange={e => setForm(f => ({ ...f, preco_venda: e.target.value }))} placeholder="0,00" className="h-9" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm font-normal">Estoque</Label>
              <Input type="number" step="1" min="0" value={form.estoque} onChange={e => setForm(f => ({ ...f, estoque: e.target.value }))} placeholder="0" className="h-9" />
            </div>
            {/* Margem calculada */}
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
              <Switch
                id="ativo"
                checked={form.ativo}
                onCheckedChange={v => setForm(f => ({ ...f, ativo: v }))}
              />
              <Label htmlFor="ativo" className="text-sm font-normal cursor-pointer">Produto ativo</Label>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={loading}>
              {loading ? 'Salvando...' : editing ? 'Atualizar' : 'Criar Produto'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmar exclusão */}
      <AlertDialog open={!!deleteId} onOpenChange={open => !open && setDeleteId(null)}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
            <AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MainLayout>
  );
};

export default ProdutosPage;
