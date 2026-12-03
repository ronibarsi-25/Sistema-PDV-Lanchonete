import React, { useEffect, useState } from 'react';
import { supabase } from '@/db/supabase';
import { useAuth } from '@/contexts/AuthContext';
import MainLayout from '@/components/layouts/MainLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import type { Profile, UserRole, PerfilPermissao, PermissoesPerfil } from '@/types/types';
import {
  Users,
  Pencil,
  Search,
  ShieldCheck,
  Shield,
  KeyRound,
  CheckCircle2,
  Lock,
  Save,
  RotateCcw,
  UserPlus,
} from 'lucide-react';
import { CadastrarUsuarioDialog } from '@/components/admin/CadastrarUsuarioDialog';
import { PermissoesUsuarioDialog } from '@/components/admin/PermissoesUsuarioDialog';
import { useNavigate } from 'react-router-dom';
import { TELAS_PADRAO_POR_ROLE, TELA_INICIAL_RECOMENDADA } from '@/utils/permissoesTelas';

const roleLabels: Record<string, string> = {
  admin: 'Administrador Geral',
  gerente: 'Gerente Operacional',
  lanchonete: 'Operador de Lanchonete',
  lavajato: 'Operador Lava-Jato',
  caixa: 'Operador de Caixa / PDV',
  financeiro: 'Financeiro / Contas',
  garcom: 'Garçom / Atendente',
  cozinha: 'Cozinha / KDS',
  user: 'Usuário Básico',
};

const roleColors: Record<string, string> = {
  admin: 'bg-primary text-primary-foreground',
  gerente: 'bg-purple-600/20 text-purple-400 border-purple-500/30',
  lanchonete: 'bg-amber-600/20 text-amber-400 border-amber-500/30',
  lavajato: 'bg-cyan-600/20 text-cyan-400 border-cyan-500/30',
  caixa: 'bg-emerald-600/20 text-emerald-400 border-emerald-500/30',
  financeiro: 'bg-indigo-600/20 text-indigo-400 border-indigo-500/30',
  garcom: 'bg-orange-600/20 text-orange-400 border-orange-500/30',
  cozinha: 'bg-blue-600/20 text-blue-400 border-blue-500/30',
  user: 'bg-muted text-muted-foreground',
};

const PERMISSOES_CONFIG: { key: keyof PermissoesPerfil; label: string; desc: string }[] = [
  { key: 'pdv', label: 'Operar PDV Unificado', desc: 'Acesso à tela de frente de caixa para lançar e finalizar vendas' },
  { key: 'caixa', label: 'Movimentações de Caixa', desc: 'Visualizar resumo do caixa e movimentações financeiras do dia' },
  { key: 'abrir_fechar_turno', label: 'Abrir / Fechar Turno', desc: 'Iniciar turno com saldo inicial e conferir fechamento cego/apurado' },
  { key: 'sangria_suprimento', label: 'Lançar Sangrias e Suprimentos', desc: 'Registrar entradas adicionais e retiradas no caixa' },
  { key: 'cancelar_itens', label: 'Cancelar Itens Sem Senha', desc: 'Se falso, exige senha de administrador para cancelar itens' },
  { key: 'cancelar_mesas', label: 'Cancelar Mesas / Comandas', desc: 'Permissão para cancelar comandas ou mesas abertas' },
  { key: 'cancelar_servicos', label: 'Cancelar Serviços de Lava-Jato', desc: 'Permissão para cancelar veículos ou lavagens da fila' },
  { key: 'estornar_vendas', label: 'Estornar Vendas Concluídas', desc: 'Cancelar vendas já liquidadas e registradas no caixa' },
  { key: 'relatorios', label: 'Acesso a Relatórios Gerenciais', desc: 'Visualizar relatórios de vendas, compras, fluxo e cancelamentos' },
  { key: 'compras', label: 'Entrada de Compras / Insumos', desc: 'Lançar notas de compras de fornecedores e estoque' },
  { key: 'financeiro', label: 'Módulo Financeiro / Fluxo', desc: 'Lançar receitas, despesas e demonstrativo consolidado' },
  { key: 'cadastros', label: 'Cadastros de Produtos e Serviços', desc: 'Criar, editar e excluir itens do cardápio e tabela de preços' },
  { key: 'convenios', label: 'Gestão de Convênios & Frotas', desc: 'Visualizar e gerenciar empresas conveniadas e importação' },
  { key: 'usuarios', label: 'Administrar Usuários e Permissões', desc: 'Acesso a esta tela de gerenciamento de permissões e perfis' },
];

const AdminUsuariosPage: React.FC = () => {
  const { profile: myProfile } = useAuth();
  const navigate = useNavigate();
  const [usuarios, setUsuarios] = useState<Profile[]>([]);
  const [filtered, setFiltered] = useState<Profile[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [editingUser, setEditingUser] = useState<Profile | null>(null);
  const [newRole, setNewRole] = useState<UserRole>('user');
  const [showCadastrarUsuario, setShowCadastrarUsuario] = useState(false);
  const [userForTelas, setUserForTelas] = useState<Profile | null>(null);
  const [showPermissoesTelas, setShowPermissoesTelas] = useState(false);

  // Permissões por cargo
  const [permissoesPerfis, setPermissoesPerfis] = useState<PerfilPermissao[]>([]);
  const [cargoSelecionado, setCargoSelecionado] = useState<string>('caixa');
  const [permissoesEdicao, setPermissoesEdicao] = useState<PermissoesPerfil>({});
  const [salvandoPermissoes, setSalvandoPermissoes] = useState(false);

  // Redirect if not admin
  useEffect(() => {
    if (myProfile && myProfile.role !== 'admin') {
      navigate('/dashboard');
      toast.error('Acesso restrito a administradores.');
    }
  }, [myProfile, navigate]);

  useEffect(() => {
    loadUsuarios();
    loadPermissoes();
  }, []);

  useEffect(() => {
    const q = search.toLowerCase();
    setFiltered(usuarios.filter(u =>
      (u.username ?? '').toLowerCase().includes(q) ||
      (u.email ?? '').toLowerCase().includes(q) ||
      (roleLabels[u.role] || u.role).toLowerCase().includes(q)
    ));
  }, [search, usuarios]);

  const loadUsuarios = async () => {
    setLoading(true);
    const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
    setUsuarios(Array.isArray(data) ? data : []);
    setLoading(false);
  };

  const loadPermissoes = async () => {
    const { data } = await supabase.from('perfis_permissoes').select('*');
    if (Array.isArray(data) && data.length > 0) {
      setPermissoesPerfis(data as PerfilPermissao[]);
      const caixaP = data.find(p => p.cargo === 'caixa') || data[0];
      if (caixaP) {
        setCargoSelecionado(caixaP.cargo);
        setPermissoesEdicao(caixaP.permissoes || {});
      }
    }
  };

  const handleSelectCargo = (cargo: string) => {
    setCargoSelecionado(cargo);
    const perfil = permissoesPerfis.find(p => p.cargo === cargo);
    if (perfil) {
      setPermissoesEdicao(perfil.permissoes || {});
    }
  };

  const handleTogglePermissao = (key: keyof PermissoesPerfil) => {
    setPermissoesEdicao(prev => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSalvarPermissoes = async () => {
    setSalvandoPermissoes(true);
    try {
      const { error } = await supabase
        .from('perfis_permissoes')
        .upsert({
          cargo: cargoSelecionado,
          nome_exibicao: roleLabels[cargoSelecionado] || cargoSelecionado,
          permissoes: permissoesEdicao,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;
      toast.success(`Permissões do perfil "${roleLabels[cargoSelecionado]}" salvas com sucesso!`);
      await loadPermissoes();
    } catch (err: any) {
      toast.error('Erro ao salvar permissões: ' + (err.message || 'Erro inesperado'));
    } finally {
      setSalvandoPermissoes(false);
    }
  };

  const openEdit = (u: Profile) => {
    setEditingUser(u);
    setNewRole(u.role);
  };

  const handleSaveRole = async () => {
    if (!editingUser) return;
    if (editingUser.id === myProfile?.id && newRole !== 'admin') {
      toast.error('Você não pode remover sua própria função de admin.');
      return;
    }
    setLoading(true);
    const padraoTelas = TELAS_PADRAO_POR_ROLE[newRole] || ['/dashboard'];
    const padraoInicial = TELA_INICIAL_RECOMENDADA[newRole] || '/dashboard';

    await supabase.from('profiles').update({
      role: newRole,
      telas_permitidas: padraoTelas,
      tela_inicial_padrao: padraoInicial,
    }).eq('id', editingUser.id);

    toast.success(`Função de ${editingUser.username ?? editingUser.email} atualizada para ${roleLabels[newRole]}!`);
    setEditingUser(null);
    await loadUsuarios();
    setLoading(false);
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary" />
              Gestão de Usuários & Níveis de Permissão
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Controle de acessos, funções e matriz de permissões granulares para funcionários e operadores
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs bg-primary/10 text-primary border-primary/30">
              Admin Master
            </Badge>
          </div>
        </div>

        <Tabs defaultValue="usuarios" className="w-full space-y-4">
          <TabsList className="grid w-full grid-cols-2 max-w-md">
            <TabsTrigger value="usuarios" className="text-xs gap-2">
              <Users className="w-3.5 h-3.5" />
              Usuários do Sistema ({usuarios.length})
            </TabsTrigger>
            <TabsTrigger value="permissoes" className="text-xs gap-2">
              <Shield className="w-3.5 h-3.5" />
              Matriz de Permissões
            </TabsTrigger>
          </TabsList>

          {/* ABA 1: USUÁRIOS */}
          <TabsContent value="usuarios" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por usuário, email ou cargo..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-9 h-9 text-xs"
                />
              </div>

              <Button
                size="sm"
                className="gap-1.5 text-xs font-semibold shrink-0"
                onClick={() => setShowCadastrarUsuario(true)}
              >
                <UserPlus className="w-4 h-4" />
                Cadastrar Novo Usuário
              </Button>
            </div>

            {filtered.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground border border-dashed rounded-lg">
                <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="font-medium text-sm">Nenhum usuário encontrado</p>
              </div>
            ) : (
              <div className="w-full overflow-x-auto rounded-lg border border-border bg-card">
                <table className="w-full min-w-max text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40">
                      <th className="text-left px-4 py-3 text-xs uppercase font-semibold text-muted-foreground whitespace-nowrap">Usuário</th>
                      <th className="text-left px-4 py-3 text-xs uppercase font-semibold text-muted-foreground whitespace-nowrap">E-mail</th>
                      <th className="text-left px-4 py-3 text-xs uppercase font-semibold text-muted-foreground whitespace-nowrap">Função / Perfil</th>
                      <th className="text-left px-4 py-3 text-xs uppercase font-semibold text-muted-foreground whitespace-nowrap">Telas Liberadas</th>
                      <th className="text-left px-4 py-3 text-xs uppercase font-semibold text-muted-foreground whitespace-nowrap">Data Cadastro</th>
                      <th className="text-right px-4 py-3 whitespace-nowrap">Ações de Acesso</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(u => {
                      const temCustom = u.telas_permitidas && Array.isArray(u.telas_permitidas) && u.telas_permitidas.length > 0;
                      const qtdTelas = temCustom ? u.telas_permitidas!.length : null;

                      return (
                      <tr key={u.id} className="border-b border-border hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0">
                              {(u.username ?? u.email ?? 'U').charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold text-foreground text-xs">{u.username ?? '—'}</p>
                              {u.id === myProfile?.id && (
                                <span className="text-[10px] text-primary font-medium">(sua conta)</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-muted-foreground text-xs font-mono">
                          {u.email ? u.email.replace('@miaoda.com', '') : '—'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <Badge variant="outline" className={cn('text-xs font-medium', roleColors[u.role] || roleColors.user)}>
                            {roleLabels[u.role] || u.role}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {u.role === 'admin' ? (
                            <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/30">
                              Todas as Telas (Total)
                            </Badge>
                          ) : temCustom ? (
                            <div className="flex flex-col gap-0.5">
                              <Badge variant="outline" className="text-[10px] bg-cyan-500/10 text-cyan-400 border-cyan-500/30">
                                Personalizado ({qtdTelas} telas)
                              </Badge>
                              {u.tela_inicial_padrao && (
                                <span className="text-[10px] text-muted-foreground font-mono">
                                  Início: {u.tela_inicial_padrao}
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="flex flex-col gap-0.5">
                              <span className="text-xs text-muted-foreground">Padrão da Função</span>
                              {u.tela_inicial_padrao && (
                                <span className="text-[10px] text-muted-foreground font-mono">
                                  Início: {u.tela_inicial_padrao}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground">
                          {u.created_at ? new Date(u.created_at).toLocaleDateString('pt-BR') : '—'}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 text-xs border-primary/40 text-primary hover:bg-primary/10"
                            onClick={() => {
                              setUserForTelas(u);
                              setShowPermissoesTelas(true);
                            }}
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Permissões de Telas
                          </Button>
                          <Button variant="ghost" size="sm" className="h-8 gap-1 text-xs" onClick={() => openEdit(u)}>
                            <Pencil className="w-3.5 h-3.5" />
                            Função
                          </Button>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </TabsContent>

          {/* ABA 2: MATRIZ DE PERMISSÕES */}
          <TabsContent value="permissoes" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* Coluna 1: Seleção de Cargo */}
              <Card className="md:col-span-1 border-border">
                <CardHeader className="p-4 pb-2">
                  <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-primary" />
                    Perfis do Sistema
                  </CardTitle>
                  <CardDescription className="text-xs">Selecione para configurar</CardDescription>
                </CardHeader>
                <CardContent className="p-2 space-y-1">
                  {Object.entries(roleLabels).map(([roleKey, label]) => {
                    const isSelected = cargoSelecionado === roleKey;
                    return (
                      <button
                        key={roleKey}
                        onClick={() => handleSelectCargo(roleKey)}
                        className={cn(
                          'w-full text-left px-3 py-2 rounded-md text-xs transition-colors flex items-center justify-between',
                          isSelected
                            ? 'bg-primary text-primary-foreground font-semibold'
                            : 'hover:bg-muted text-foreground'
                        )}
                      >
                        <span>{label}</span>
                        {roleKey === 'admin' && (
                          <Lock className="w-3 h-3 opacity-70" />
                        )}
                      </button>
                    );
                  })}
                </CardContent>
              </Card>

              {/* Coluna 2: Configuração de Permissões */}
              <Card className="md:col-span-3 border-border">
                <CardHeader className="p-4 border-b border-border flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-sm font-bold flex items-center gap-2">
                      Permissões de: <span className="text-primary">{roleLabels[cargoSelecionado] || cargoSelecionado}</span>
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Ative ou desative os acessos permitidos para este perfil de colaborador
                    </CardDescription>
                  </div>
                  <Button
                    size="sm"
                    className="h-8 text-xs gap-1.5"
                    onClick={handleSalvarPermissoes}
                    disabled={salvandoPermissoes}
                  >
                    <Save className="w-3.5 h-3.5" />
                    {salvandoPermissoes ? 'Salvando...' : 'Salvar Alterações'}
                  </Button>
                </CardHeader>
                <CardContent className="p-4 space-y-4">
                  {cargoSelecionado === 'admin' ? (
                    <div className="p-4 rounded-lg bg-primary/10 border border-primary/20 text-xs text-primary flex items-start gap-2.5">
                      <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0" />
                      <div>
                        <p className="font-semibold">Perfil Administrador Geral</p>
                        <p className="text-muted-foreground mt-0.5">
                          O perfil Administrador possui acesso mestre irrestrito por padrão a todos os módulos, relatórios e autorização de cancelamentos.
                        </p>
                      </div>
                    </div>
                  ) : null}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {PERMISSOES_CONFIG.map(({ key, label, desc }) => {
                      const enabled = cargoSelecionado === 'admin' ? true : !!permissoesEdicao[key];
                      return (
                        <div
                          key={key}
                          className={cn(
                            'p-3 rounded-lg border flex items-start justify-between gap-3 transition-colors',
                            enabled ? 'border-primary/40 bg-primary/5' : 'border-border bg-card'
                          )}
                        >
                          <div className="space-y-0.5 flex-1 min-w-0">
                            <Label className="text-xs font-semibold text-foreground cursor-pointer" onClick={() => cargoSelecionado !== 'admin' && handleTogglePermissao(key)}>
                              {label}
                            </Label>
                            <p className="text-[11px] text-muted-foreground leading-relaxed">{desc}</p>
                          </div>
                          <Switch
                            checked={enabled}
                            disabled={cargoSelecionado === 'admin'}
                            onCheckedChange={() => handleTogglePermissao(key)}
                            className="mt-0.5 shrink-0"
                          />
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* MODAL EDITAR CARGO DO USUÁRIO */}
      <Dialog open={!!editingUser} onOpenChange={open => !open && setEditingUser(null)}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">
              Alterar Cargo de {editingUser?.username ?? editingUser?.email}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Selecione a Função / Cargo</Label>
              <Select value={newRole} onValueChange={v => setNewRole(v as UserRole)}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(roleLabels).map(([k, v]) => (
                    <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="p-3 rounded-lg bg-muted/40 border border-border text-xs text-muted-foreground">
              O cargo atribui automaticamente as permissões configuradas na <strong className="text-foreground">Matriz de Permissões</strong>.
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditingUser(null)}>Cancelar</Button>
            <Button size="sm" onClick={handleSaveRole} disabled={loading}>
              {loading ? 'Salvando...' : 'Salvar Alteração'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CadastrarUsuarioDialog
        open={showCadastrarUsuario}
        onOpenChange={setShowCadastrarUsuario}
        onSuccess={loadUsuarios}
      />

      <PermissoesUsuarioDialog
        open={showPermissoesTelas}
        onOpenChange={setShowPermissoesTelas}
        usuario={userForTelas}
        onSuccess={loadUsuarios}
      />
    </MainLayout>
  );
};

export default AdminUsuariosPage;

