import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { useEmpresaBranding } from '@/hooks/useEmpresaBranding';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ThemeCustomizer } from '@/components/theme/ThemeCustomizer';
import { useTheme } from '@/contexts/ThemeContext';
import {
  LayoutDashboard,
  UtensilsCrossed,
  TableProperties,
  ChefHat,
  Bike,
  Car,
  Package,
  Wrench,
  Users,
  ShoppingCart,
  Menu,
  LogOut,
  Settings,
  Receipt,
  User,
  Download,
  MonitorSmartphone,
  CreditCard,
  TrendingDown,
  WifiOff,
  RefreshCw,
  HardDrive,
  Bell,
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  Building2,
  Briefcase,
  Calendar,
  FileSpreadsheet,
  BarChart3,
  Store,
  Palette,
  Sun,
  Moon,
} from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import { useParcelaAlerts } from '@/hooks/useParcelaAlerts';

interface NavItem {
  label: string;
  path: string;
  icon: React.ElementType;
  group?: string;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { label: 'Dashboard',     path: '/dashboard',   icon: LayoutDashboard, group: 'geral' },
  { label: 'PDV Unificado', path: '/pdv',         icon: Store,           group: 'geral' },
  { label: 'Relatórios',    path: '/relatorios',  icon: BarChart3,       group: 'geral' },
  { label: 'Agenda',        path: '/agenda',      icon: CalendarDays,    group: 'geral' },
  { label: 'Caixa',         path: '/caixa',        icon: Receipt,         group: 'geral' },
  { label: 'Crediário',     path: '/crediario',    icon: CreditCard,      group: 'geral' },
  { label: 'Fluxo de Caixa',path: '/fluxo-caixa', icon: TrendingDown,    group: 'geral' },
  { label: 'Mesas',         path: '/mesas',        icon: TableProperties, group: 'lanchonete' },
  { label: 'Cozinha',       path: '/cozinha',      icon: ChefHat,         group: 'lanchonete' },
  { label: 'Delivery',      path: '/delivery',     icon: Bike,            group: 'lanchonete' },
  { label: 'Fila Lava-Jato',path: '/lavajato',     icon: Car,             group: 'lavajato' },
  { label: 'Convênios & Frotas', path: '/convenios-lavajato', icon: FileSpreadsheet, group: 'lavajato' },
  { label: 'Produtos',      path: '/produtos',     icon: Package,         group: 'cadastros' },
  { label: 'Serviços',      path: '/servicos',     icon: Wrench,          group: 'cadastros' },
  { label: 'Clientes',      path: '/clientes',     icon: Users,           group: 'cadastros' },
  { label: 'Reservas',      path: '/reservas',     icon: Calendar,        group: 'cadastros' },
  { label: 'Agend. LJ',     path: '/agendamentos-lavajato', icon: CalendarClock, group: 'cadastros' },
  { label: 'Usuários',      path: '/admin/usuarios',icon: Settings,       group: 'admin', adminOnly: true },
  { label: 'Funcionários',  path: '/funcionarios',  icon: Briefcase,      group: 'admin' },
  { label: 'Backup & Export',path: '/backup',       icon: HardDrive,      group: 'admin' },
  { label: 'Configurações', path: '/configuracoes', icon: Building2,      group: 'admin' },
];

const groups = [
  { key: 'geral', label: 'Geral' },
  { key: 'lanchonete', label: 'Lanchonete' },
  { key: 'lavajato', label: 'Lava-Jato' },
  { key: 'cadastros', label: 'Cadastros' },
  { key: 'admin', label: 'Administração' },
];

interface SidebarContentProps {
  onItemClick?: () => void;
}

const SidebarContent: React.FC<SidebarContentProps> = ({ onItemClick }) => {
  const location = useLocation();
  const { profile, temAcessoTela } = useAuth();
  const { nomeFantasia, logoUrl } = useEmpresaBranding();

  const visibleItems = navItems.filter((item) => {
    if (item.adminOnly && profile?.role !== 'admin') return false;

    // Isolamento estrito por setor conforme perfil (RBAC)
    if (profile?.role === 'lavajato') {
      const allowedLavaJato = ['/dashboard', '/lavajato', '/convenios-lavajato', '/agendamentos-lavajato', '/servicos', '/agenda'];
      if (!allowedLavaJato.includes(item.path)) return false;
    } else if (profile?.role === 'lanchonete') {
      const allowedLanchonete = ['/dashboard', '/mesas', '/cozinha', '/delivery', '/reservas', '/produtos', '/agenda'];
      if (!allowedLanchonete.includes(item.path)) return false;
    } else if (profile?.role === 'caixa') {
      const allowedCaixa = ['/dashboard', '/pdv', '/caixa', '/crediario', '/clientes'];
      if (!allowedCaixa.includes(item.path)) return false;
    } else if (profile?.role === 'financeiro') {
      const allowedFinanceiro = ['/dashboard', '/caixa', '/crediario', '/fluxo-caixa', '/relatorios'];
      if (!allowedFinanceiro.includes(item.path)) return false;
    } else if (profile?.role === 'cozinha') {
      if (item.path !== '/cozinha') return false;
    } else if (profile?.role === 'garcom') {
      if (!['/mesas', '/delivery', '/reservas'].includes(item.path)) return false;
    }

    return temAcessoTela(item.path);
  });

  return (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={`Logotipo ${nomeFantasia ?? 'da empresa'}`}
              className="h-8 w-8 rounded-lg object-contain bg-sidebar-accent/40 p-0.5 shrink-0"
            />
          ) : (
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary shrink-0">
              <UtensilsCrossed className="w-4 h-4 text-primary-foreground" />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-bold text-sidebar-foreground truncate">{nomeFantasia || 'Sistema PDV'}</p>
            <p className="text-xs text-sidebar-foreground/60 truncate">Lanchonete & Lava-Jato</p>
          </div>
        </div>
      </div>
      {/* Nav */}
      <nav className="flex-1 overflow-y-auto p-2 space-y-4">
        {groups.map(group => {
          const items = visibleItems.filter(item => item.group === group.key);
          if (items.length === 0) return null;
          return (
            <div key={group.key}>
              <p className="px-3 py-1 text-xs font-medium uppercase tracking-wider text-sidebar-foreground/40">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {items.map(item => {
                  const Icon = item.icon;
                  const isActive = location.pathname === item.path;
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={onItemClick}
                      className={cn(
                        'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors min-h-[44px]',
                        isActive
                          ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                          : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                      )}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                      {item.group === 'lanchonete' && (
                        <span className="ml-auto w-2 h-2 rounded-full bg-primary shrink-0" />
                      )}
                      {item.group === 'lavajato' && (
                        <span className="ml-auto w-2 h-2 rounded-full bg-lavajato shrink-0" />
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
    </div>
  );
};

interface MainLayoutProps {
  children: React.ReactNode;
}

const NotificationBell: React.FC = () => {
  const { vencidas, proximas, total, loading, refresh } = useParcelaAlerts();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="h-9 w-9 flex items-center justify-center">
        <Bell className="w-5 h-5 text-muted-foreground" />
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-9 w-9 relative">
          <Bell className="w-5 h-5 text-muted-foreground" />
          {total > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-destructive text-[10px] text-destructive-foreground font-bold px-1">
              {total}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 p-0">
        <div className="px-3 py-2.5 border-b border-border flex items-center justify-between">
          <p className="text-xs font-semibold">Notificações</p>
          <button onClick={refresh} className="text-xs text-primary hover:underline">Atualizar</button>
        </div>
        {total === 0 ? (
          <div className="px-3 py-6 text-center">
            <Bell className="w-6 h-6 mx-auto text-muted-foreground/40" />
            <p className="text-xs text-muted-foreground mt-1">Nenhuma notificação</p>
          </div>
        ) : (
          <div className="max-h-72 overflow-y-auto divide-y divide-border">
            {vencidas.length > 0 && (
              <div>
                <p className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-destructive font-semibold bg-destructive/5">
                  Parcelas vencidas ({vencidas.length})
                </p>
                {vencidas.map(v => (
                  <button
                    key={v.id}
                    onClick={() => navigate('/crediario')}
                    className="w-full flex items-start gap-2 px-3 py-2 text-left hover:bg-muted transition-colors"
                  >
                    <AlertTriangle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate">{v.cliente_nome}</p>
                      <p className="text-[11px] text-muted-foreground truncate">{v.crediario_descricao}</p>
                      <p className="text-[11px] text-destructive font-medium">
                        {v.diasAtraso} dia{v.diasAtraso > 1 ? 's' : ''} atrasado · R$ {v.valor.toFixed(2)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
            {proximas.length > 0 && (
              <div>
                <p className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-warning font-semibold bg-warning/5">
                  Vencendo em breve ({proximas.length})
                </p>
                {proximas.map(p => (
                  <button
                    key={p.id}
                    onClick={() => navigate('/crediario')}
                    className="w-full flex items-start gap-2 px-3 py-2 text-left hover:bg-muted transition-colors"
                  >
                    <CalendarClock className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate">{p.cliente_nome}</p>
                      <p className="text-[11px] text-muted-foreground truncate">{p.crediario_descricao}</p>
                      <p className="text-[11px] text-warning font-medium">
                        Vence em {p.diasAtraso} dia{p.diasAtraso > 1 ? 's' : ''} · R$ {p.valor.toFixed(2)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="px-3 py-2 border-t border-border">
          <button
            onClick={() => navigate('/crediario')}
            className="text-xs text-primary hover:underline w-full text-center"
          >
            Ver todas as parcelas
          </button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const roleBadges: Record<string, { label: string; className: string }> = {
  admin: { label: 'Admin', className: 'bg-primary/20 text-primary border-primary/30' },
  lavajato: { label: 'Lava-Jato', className: 'bg-lavajato/20 text-lavajato border-lavajato/30' },
  lanchonete: { label: 'Lanchonete', className: 'bg-amber-500/20 text-amber-500 border-amber-500/30' },
  caixa: { label: 'Caixa / PDV', className: 'bg-emerald-500/20 text-emerald-500 border-emerald-500/30' },
  financeiro: { label: 'Financeiro', className: 'bg-indigo-500/20 text-indigo-500 border-indigo-500/30' },
  cozinha: { label: 'Cozinha', className: 'bg-blue-500/20 text-blue-500 border-blue-500/30' },
  garcom: { label: 'Garçom', className: 'bg-orange-500/20 text-orange-500 border-orange-500/30' },
  user: { label: 'Básico', className: 'bg-muted text-muted-foreground' },
};

const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const { profile, signOut, temAcessoTela, telaInicialPadrao } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const { mode, toggleMode } = useTheme();
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const { isOnline, syncing, syncNow } = useOfflineSync();

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const { logoUrl } = useEmpresaBranding();
  const currentItem = navItems.find(item => item.path === location.pathname);

  return (
    <div className="flex min-h-screen w-full bg-background">
      {/* Sidebar desktop */}
      <aside className="hidden lg:flex flex-col w-60 shrink-0 bg-sidebar border-r border-sidebar-border">
        <SidebarContent />
      </aside>

      {/* Main content */}
      <div className="flex-1 min-w-0 flex flex-col overflow-x-hidden">
        {/* Banner offline */}
        {!isOnline && (
          <div className="flex items-center justify-between gap-2 px-4 py-2 bg-warning/90 text-warning-foreground text-xs animate-fade-in">
            <span className="flex items-center gap-1.5">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              Sem conexão — dados em cache. Alterações serão sincronizadas ao reconectar.
            </span>
            <button onClick={syncNow} className="flex items-center gap-1 underline shrink-0">
              <RefreshCw className={cn('w-3 h-3', syncing && 'animate-spin')} />
              Sincronizar
            </button>
          </div>
        )}
        {/* Header */}
        <header className="sticky top-0 z-30 flex items-center gap-3 h-14 px-4 bg-card border-b border-border shadow-sm">
          {/* Mobile hamburger */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden shrink-0">
                <Menu className="w-5 h-5" />
                <span className="sr-only">Menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-64 bg-sidebar">
              <SidebarContent onItemClick={() => setMobileOpen(false)} />
            </SheetContent>
          </Sheet>

          {logoUrl && (
            <img src={logoUrl} alt="Logotipo da empresa" className="lg:hidden h-7 w-7 rounded object-contain shrink-0" />
          )}

          <div className="flex-1 min-w-0">
            <h1 className="text-sm font-semibold text-foreground truncate">
              {currentItem?.label ?? 'PDV'}
            </h1>
          </div>

          {/* Botão instalar PWA — aparece apenas quando disponível e não instalado */}
          {isInstallable && !isInstalled && (
            <Button
              variant="outline"
              size="sm"
              onClick={install}
              className="hidden sm:flex h-8 gap-1.5 animate-fade-in text-xs border-primary/40 text-primary hover:bg-primary/10"
              title="Instalar app no desktop"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Instalar</span>
            </Button>
          )}
          {isInstalled && (
            <span className="hidden sm:flex items-center gap-1 text-xs text-success">
              <MonitorSmartphone className="w-3.5 h-3.5" />
              <span className="sr-only md:not-sr-only">Instalado</span>
            </span>
          )}

          {/* Alternância rápida claro/escuro */}
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 shrink-0"
            onClick={toggleMode}
            title={mode === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
          >
            {mode === 'dark' ? (
              <Sun className="w-5 h-5 text-muted-foreground" />
            ) : (
              <Moon className="w-5 h-5 text-muted-foreground" />
            )}
            <span className="sr-only">Alternar tema</span>
          </Button>

          {/* Notification Bell */}
          <NotificationBell />

          {/* User menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="flex items-center gap-2 h-9 px-2">
                <Avatar className="w-7 h-7">
                  <AvatarFallback className="text-xs bg-primary text-primary-foreground">
                    {profile?.username?.charAt(0)?.toUpperCase() ?? 'U'}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden md:block text-sm font-medium">{profile?.username ?? 'Usuário'}</span>
                {profile?.role && roleBadges[profile.role] && (
                  <Badge variant="outline" className={cn("hidden md:flex text-xs", roleBadges[profile.role].className)}>
                    {roleBadges[profile.role].label}
                  </Badge>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel>
                <p className="text-sm font-medium">{profile?.username}</p>
                <p className="text-xs text-muted-foreground capitalize">{profile?.role}</p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {profile?.role === 'admin' && (
                <DropdownMenuItem onClick={() => navigate('/admin/usuarios')}>
                  <Settings className="w-4 h-4 mr-2" />
                  Usuários
                </DropdownMenuItem>
              )}
              {temAcessoTela('/dashboard') ? (
                <DropdownMenuItem onClick={() => navigate('/dashboard')}>
                  <LayoutDashboard className="w-4 h-4 mr-2" />
                  Dashboard
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => navigate(telaInicialPadrao || '/')}>
                  <Store className="w-4 h-4 mr-2" />
                  Minha Tela Inicial
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => setThemeOpen(true)}>
                <Palette className="w-4 h-4 mr-2" />
                Tema e Aparência
              </DropdownMenuItem>
              {isInstallable && !isInstalled && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={install} className="text-primary">
                    <Download className="w-4 h-4 mr-2" />
                    Instalar no desktop
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleSignOut} className="text-destructive">
                <LogOut className="w-4 h-4 mr-2" />
                Sair
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        {/* Page content */}
        <main className="flex-1 p-4 md:p-6 overflow-x-hidden">
          {children}
        </main>
      </div>

      {/* Modal de personalização de tema */}
      <Dialog open={themeOpen} onOpenChange={setThemeOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              <Palette className="w-4 h-4 text-primary" />
              Tema e Aparência
            </DialogTitle>
            <DialogDescription className="text-xs">
              Escolha o modo de exibição e a paleta de cores do sistema. A alteração é aplicada na hora.
            </DialogDescription>
          </DialogHeader>
          <ThemeCustomizer />
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MainLayout;
