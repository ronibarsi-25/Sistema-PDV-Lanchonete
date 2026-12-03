import React, { useEffect } from 'react';
import { BrowserRouter, HashRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import { toast } from '@/components/ui/sonner';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { LicenseGate } from '@/components/LicenseGate';
import { routes } from './routes';
import { supabase } from '@/db/supabase';

const PUBLIC_PATHS = ['/login', '/registro', '/termos', '/privacidade'];

const RouteAccessBlocked: React.FC<{ targetPath: string; fallbackPath: string }> = ({ targetPath, fallbackPath }) => {
  const { profile } = useAuth();
  useEffect(() => {
    toast.error(
      `Acesso restrito: seu perfil (${profile?.role || 'operador'}) não tem permissão para acessar "${targetPath}". Redirecionado para o seu setor.`,
      { id: `blocked-${targetPath}` }
    );
  }, [targetPath, profile?.role]);

  return <Navigate to={fallbackPath} replace />;
};

const GuardedRoute: React.FC<{ element: React.ReactNode; isPublic?: boolean }> = ({ element, isPublic }) => {
  const { user, loading, telaInicialPadrao, temAcessoTela } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="text-muted-foreground text-sm">Carregando permissões...</div>
      </div>
    );
  }

  if (!user && !isPublic) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Redireciona usuário autenticado para fora de login/registro
  if (user && (location.pathname === '/login' || location.pathname === '/registro')) {
    return <Navigate to={telaInicialPadrao || '/dashboard'} replace />;
  }

  // Verificar se o usuário autenticado tem permissão para a rota solicitada
  if (user && !isPublic && location.pathname !== '/' && !temAcessoTela(location.pathname)) {
    return <RouteAccessBlocked targetPath={location.pathname} fallbackPath={telaInicialPadrao || '/dashboard'} />;
  }

  return <>{element}</>;
};

const ToastListener: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;
    let dismissed = false;
    const hoje = new Date().toISOString().split('T')[0];
    const proxSemana = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const check = async () => {
      if (dismissed) return;
      const [{ count: vencidas }, { count: proximas }] = await Promise.all([
        supabase
          .from('crediario_parcelas')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'pendente')
          .lt('vencimento', hoje),
        supabase
          .from('crediario_parcelas')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'pendente')
          .gte('vencimento', hoje)
          .lte('vencimento', proxSemana),
      ]);
      if (vencidas && vencidas > 0) {
        toast.warning(`${vencidas} parcela${vencidas > 1 ? 's' : ''} vencida${vencidas > 1 ? 's' : ''} no crediário`, {
          description: 'Acesse o módulo Crediário para regularizar',
          action: { label: 'Ver', onClick: () => navigate('/crediario') },
          duration: 8000,
        });
      }
      if (proximas && proximas > 0) {
        toast.info(`${proximas} parcela${proximas > 1 ? 's' : ''} vence${proximas > 1 ? 'm' : ''} em breve`, {
          description: 'Fique atento ao prazo de vencimento',
          duration: 6000,
        });
      }
    };

    // Delay to avoid toast spam on reload
    const timer = setTimeout(check, 2000);
    return () => { dismissed = true; clearTimeout(timer); };
  }, [user]);

  return null;
};

const AppRoutes: React.FC = () => {
  return (
    <>
      <ToastListener />
      <Routes>
        {routes.map((route, index) => (
          <Route
            key={index}
            path={route.path}
            element={<GuardedRoute element={route.element} isPublic={route.public} />}
          />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
};

const isElectron = typeof window !== 'undefined' && Boolean(window.electronAPI?.isElectron);
const Router = isElectron ? HashRouter : BrowserRouter;

const App: React.FC = () => {
  return (
    <Router>
      <ThemeProvider>
        <LicenseGate>
          <AuthProvider>
            <AppRoutes />
            <Toaster richColors position="top-right" />
          </AuthProvider>
        </LicenseGate>
      </ThemeProvider>
    </Router>
  );
};

export default App;
