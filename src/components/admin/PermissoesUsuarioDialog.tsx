import React, { useState, useEffect } from 'react';
import { supabase } from '@/db/supabase';
import { useAuth } from '@/contexts/AuthContext';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from '@/components/ui/sonner';
import {
  ShieldCheck,
  LayoutDashboard,
  Store,
  TableProperties,
  ChefHat,
  Bike,
  Car,
  FileSpreadsheet,
  Receipt,
  CreditCard,
  TrendingDown,
  BarChart3,
  Package,
  Wrench,
  Users,
  Building2,
  Settings,
  HardDrive,
  Briefcase,
  Calendar,
  CalendarClock,
  Sparkles,
  CheckCircle2,
  Sliders,
  RotateCcw,
  Loader2,
} from 'lucide-react';
import type { Profile, UserRole } from '@/types/types';
import {
  TODAS_AS_TELAS,
  TELAS_PADRAO_POR_ROLE,
  TELA_INICIAL_RECOMENDADA,
  TelaDefinicao,
} from '@/utils/permissoesTelas';

interface PermissoesUsuarioDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  usuario: Profile | null;
  onSuccess?: () => void;
}

const ICONS_MAP: Record<string, React.ElementType> = {
  '/dashboard': LayoutDashboard,
  '/pdv': Store,
  '/mesas': TableProperties,
  '/cozinha': ChefHat,
  '/delivery': Bike,
  '/lavajato': Car,
  '/convenios-lavajato': FileSpreadsheet,
  '/agendamentos-lavajato': CalendarClock,
  '/caixa': Receipt,
  '/crediario': CreditCard,
  '/fluxo-caixa': TrendingDown,
  '/relatorios': BarChart3,
  '/produtos': Package,
  '/servicos': Wrench,
  '/clientes': Users,
  '/reservas': Calendar,
  '/funcionarios': Briefcase,
  '/backup': HardDrive,
  '/configuracoes': Building2,
  '/admin/usuarios': Settings,
};

const roleOptions: { value: UserRole; label: string }[] = [
  { value: 'admin', label: 'Administrador Geral' },
  { value: 'caixa', label: 'Operador de Caixa / PDV' },
  { value: 'lanchonete', label: 'Operador Lanchonete' },
  { value: 'lavajato', label: 'Operador Lava-Jato' },
  { value: 'financeiro', label: 'Financeiro / Contas' },
  { value: 'garcom', label: 'Garçom / Atendente' },
  { value: 'cozinha', label: 'Cozinha / KDS' },
  { value: 'user', label: 'Usuário Básico' },
];

export const PermissoesUsuarioDialog: React.FC<PermissoesUsuarioDialogProps> = ({
  open,
  onOpenChange,
  usuario,
  onSuccess,
}) => {
  const { profile: loggedProfile, refreshProfile } = useAuth();
  const [role, setRole] = useState<UserRole>('caixa');
  const [telasSelecionadas, setTelasSelecionadas] = useState<string[]>([]);
  const [telaInicial, setTelaInicial] = useState<string>('/dashboard');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (usuario && open) {
      setRole(usuario.role || 'caixa');

      // Se já tem telas_permitidas customizadas, usa elas; caso contrário, usa o padrão do cargo
      const telasIniciais =
        usuario.telas_permitidas && usuario.telas_permitidas.length > 0
          ? usuario.telas_permitidas
          : TELAS_PADRAO_POR_ROLE[usuario.role] || ['/dashboard'];

      setTelasSelecionadas(telasIniciais);

      const telaPadrao =
        usuario.tela_inicial_padrao ||
        TELA_INICIAL_RECOMENDADA[usuario.role] ||
        telasIniciais[0] ||
        '/dashboard';

      setTelaInicial(telaPadrao);
    }
  }, [usuario, open]);

  const toggleTela = (path: string) => {
    setTelasSelecionadas((prev) => {
      const exists = prev.includes(path);
      const next = exists ? prev.filter((p) => p !== path) : [...prev, path];

      // Se desmarcou a tela inicial atual, mudar para a primeira restante
      if (exists && telaInicial === path) {
        setTelaInicial(next[0] || '/dashboard');
      }

      return next;
    });
  };

  const aplicarPreset = (tipo: 'lavajato' | 'cozinha' | 'mesas' | 'pdv' | 'todas' | 'limpar' | 'padrao_cargo') => {
    switch (tipo) {
      case 'lavajato':
        setTelasSelecionadas(['/lavajato', '/convenios-lavajato', '/agendamentos-lavajato']);
        setTelaInicial('/lavajato');
        toast.info('Preset aplicado: Somente Lava-Jato');
        break;
      case 'cozinha':
        setTelasSelecionadas(['/cozinha']);
        setTelaInicial('/cozinha');
        toast.info('Preset aplicado: Somente Cozinha / KDS');
        break;
      case 'mesas':
        setTelasSelecionadas(['/mesas', '/delivery', '/reservas']);
        setTelaInicial('/mesas');
        toast.info('Preset aplicado: Somente Mesas / Garçom');
        break;
      case 'pdv':
        setTelasSelecionadas(['/pdv', '/caixa', '/crediario', '/clientes']);
        setTelaInicial('/pdv');
        toast.info('Preset aplicado: Somente Caixa / PDV');
        break;
      case 'todas':
        setTelasSelecionadas(TODAS_AS_TELAS.map((t) => t.path));
        setTelaInicial('/dashboard');
        toast.info('Todas as telas foram liberadas');
        break;
      case 'limpar':
        setTelasSelecionadas([]);
        toast.warning('Todas as telas foram desmarcadas');
        break;
      case 'padrao_cargo':
        const padrao = TELAS_PADRAO_POR_ROLE[role] || ['/dashboard'];
        setTelasSelecionadas(padrao);
        setTelaInicial(TELA_INICIAL_RECOMENDADA[role] || padrao[0] || '/dashboard');
        toast.info('Restaurado padrão da função selecionada');
        break;
    }
  };

  const salvar = async () => {
    if (!usuario) return;

    if (telasSelecionadas.length === 0) {
      toast.error('O usuário precisa ter ao menos uma tela permitida para poder acessar o sistema.');
      return;
    }

    setSaving(true);
    try {
      // 1. Invocar a RPC segura
      const { data, error } = await supabase.rpc('salvar_permissoes_usuario', {
        p_usuario_id: usuario.id,
        p_telas: telasSelecionadas,
        p_tela_inicial: telaInicial,
        p_role: role,
      });

      if (error) {
        // Fallback caso a RPC retorne erro de permissão ou assinatura
        const { error: updateErr } = await supabase
          .from('profiles')
          .update({
            role,
            telas_permitidas: telasSelecionadas,
            tela_inicial_padrao: telaInicial,
          })
          .eq('id', usuario.id);

        if (updateErr) throw updateErr;
      }

      toast.success(`Permissões do usuário @${usuario.username || 'operador'} salvas com sucesso!`);

      // Se for o próprio perfil logado, atualizar na hora
      if (loggedProfile?.id === usuario.id) {
        await refreshProfile();
      }

      onSuccess?.();
      onOpenChange(false);
    } catch (err: any) {
      console.error(err);
      toast.error('Erro ao salvar permissões: ' + (err.message || 'Falha na comunicação'));
    } finally {
      setSaving(false);
    }
  };

  const grupos = ['Geral', 'Lanchonete', 'Lava-Jato', 'Financeiro', 'Cadastros', 'Administração'] as const;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-2xl max-h-[92dvh] flex flex-col p-0 overflow-hidden">
        {/* Header fixo */}
        <DialogHeader className="p-4 sm:p-5 pb-3 border-b border-border bg-card">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Sliders className="w-5 h-5 text-primary" />
              <span>Personalizar Permissões: @{usuario?.username || 'usuário'}</span>
            </DialogTitle>
            <Badge variant="outline" className="font-mono text-xs">
              {telasSelecionadas.length} de {TODAS_AS_TELAS.length} telas liberadas
            </Badge>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            Apenas o administrador pode definir o que será visto e acessado por este usuário específico.
          </DialogDescription>
        </DialogHeader>

        {/* Conteúdo com rolagem interna */}
        <ScrollArea className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          <div className="space-y-4">
            {/* Cargo e Tela Inicial Padrão */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 rounded-lg border border-border bg-muted/20">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-foreground">Perfil / Função Principal</Label>
                <Select value={role} onValueChange={(v) => setRole(v as UserRole)}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {roleOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value} className="text-xs">
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-foreground flex items-center justify-between">
                  <span>Tela Inicial ao Fazer Login</span>
                  <span className="text-[10px] text-muted-foreground font-normal">(Redirecionamento)</span>
                </Label>
                <Select value={telaInicial} onValueChange={setTelaInicial}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TODAS_AS_TELAS.map((tela) => {
                      const habilitada = telasSelecionadas.includes(tela.path);
                      return (
                        <SelectItem key={tela.path} value={tela.path} className="text-xs">
                          {tela.label} {!habilitada ? '(Não liberada)' : '✓'}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Presets Rápidos */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-primary" />
                <span>Atalhos Rápidos de Configuração (Clique para aplicar):</span>
              </Label>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border-cyan-500/30 gap-1"
                  onClick={() => aplicarPreset('lavajato')}
                >
                  <Car className="w-3 h-3" />
                  Somente Lava-Jato
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border-blue-500/30 gap-1"
                  onClick={() => aplicarPreset('cozinha')}
                >
                  <ChefHat className="w-3 h-3" />
                  Somente Cozinha
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border-amber-500/30 gap-1"
                  onClick={() => aplicarPreset('mesas')}
                >
                  <TableProperties className="w-3 h-3" />
                  Somente Mesas / Garçom
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/30 gap-1"
                  onClick={() => aplicarPreset('pdv')}
                >
                  <Store className="w-3 h-3" />
                  Somente Caixa / PDV
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1"
                  onClick={() => aplicarPreset('padrao_cargo')}
                >
                  <RotateCcw className="w-3 h-3" />
                  Padrão do Cargo
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs text-muted-foreground hover:text-foreground"
                  onClick={() => aplicarPreset('todas')}
                >
                  Liberar Todas
                </Button>
              </div>
            </div>

            {/* Listagem de Telas por Grupo */}
            <div className="space-y-4 pt-2">
              {grupos.map((grupo) => {
                const telasGrupo = TODAS_AS_TELAS.filter((t) => t.grupo === grupo);
                if (telasGrupo.length === 0) return null;

                const selecionadasNoGrupo = telasGrupo.filter((t) => telasSelecionadas.includes(t.path)).length;

                return (
                  <div key={grupo} className="rounded-lg border border-border overflow-hidden bg-card/60">
                    <div className="px-3 py-2 bg-muted/40 border-b border-border flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                        {grupo}
                      </span>
                      <span className="text-[11px] text-muted-foreground font-mono">
                        {selecionadasNoGrupo} / {telasGrupo.length} ativas
                      </span>
                    </div>

                    <div className="divide-y divide-border">
                      {telasGrupo.map((tela) => {
                        const Icon = ICONS_MAP[tela.path] || LayoutDashboard;
                        const ativa = telasSelecionadas.includes(tela.path);
                        const isTelaInicial = telaInicial === tela.path;

                        return (
                          <div
                            key={tela.path}
                            className={`flex items-center justify-between p-2.5 transition-colors ${
                              ativa ? 'bg-primary/5' : 'opacity-70 hover:opacity-100'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 pr-3">
                              <div
                                className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                                  ativa
                                    ? 'bg-primary/20 text-primary border border-primary/30'
                                    : 'bg-muted text-muted-foreground'
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-semibold text-foreground truncate">
                                    {tela.label}
                                  </span>
                                  <span className="text-[10px] font-mono text-muted-foreground">
                                    {tela.path}
                                  </span>
                                  {isTelaInicial && (
                                    <Badge variant="secondary" className="text-[9px] h-4 px-1 bg-primary/30 text-primary border-primary/40 font-semibold">
                                      Tela Inicial
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-[11px] text-muted-foreground line-clamp-1">
                                  {tela.descricao}
                                </p>
                              </div>
                            </div>

                            <div className="shrink-0 flex items-center gap-2">
                              <Switch
                                checked={ativa}
                                onCheckedChange={() => toggleTela(tela.path)}
                                aria-label={`Permitir tela ${tela.label}`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </ScrollArea>

        {/* Footer fixo */}
        <DialogFooter className="p-4 border-t border-border bg-card flex flex-row items-center justify-between sm:justify-between gap-2">
          <div className="text-xs text-muted-foreground">
            {telasSelecionadas.length === 0 ? (
              <span className="text-destructive font-medium">Nenhuma tela selecionada!</span>
            ) : (
              <span>Inicia em: <strong className="text-foreground">{telaInicial}</strong></span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={salvar}
              disabled={saving}
              className="gap-1.5"
            >
              {saving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Salvar Permissões
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
