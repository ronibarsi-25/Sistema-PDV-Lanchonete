import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import LoginPage from './pages/LoginPage';
import RegistroPage from './pages/RegistroPage';
import DashboardPage from './pages/DashboardPage';
import MesasPage from './pages/MesasPage';
import CozinhaPage from './pages/CozinhaPage';
import DeliveryPage from './pages/DeliveryPage';
import LavaJatoPage from './pages/LavaJatoPage';
import ProdutosPage from './pages/ProdutosPage';
import ServicosPage from './pages/ServicosPage';
import ClientesPage from './pages/ClientesPage';
import CaixaPage from './pages/CaixaPage';
import AdminUsuariosPage from './pages/AdminUsuariosPage';
import CrediarioPage from './pages/CrediarioPage';
import FluxoCaixaPage from './pages/FluxoCaixaPage';
import BackupPage from './pages/BackupPage';
import ConfigPage from './pages/ConfigPage';
import FuncionariosPage from './pages/FuncionariosPage';
import ReservasPage from './pages/ReservasPage';
import AgendamentosLavaJatoPage from './pages/AgendamentosLavaJatoPage';
import ConveniosLavaJatoPage from './pages/ConveniosLavaJatoPage';
import PDVPage from './pages/PDVPage';
import RelatoriosPage from './pages/RelatoriosPage';
import AgendaPage from './pages/AgendaPage';

export interface RouteConfig {
  name: string;
  path: string;
  element: ReactNode;
  visible?: boolean;
  public?: boolean;
}

const HomeRedirect = () => {
  const { user, telaInicialPadrao, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={telaInicialPadrao || '/dashboard'} replace />;
};

export const routes: RouteConfig[] = [
  { name: 'Início', path: '/', element: <HomeRedirect />, public: true },
  { name: 'Login', path: '/login', element: <LoginPage />, public: true },
  { name: 'Registro', path: '/registro', element: <Navigate to="/login" replace />, public: true },
  { name: 'Dashboard', path: '/dashboard', element: <DashboardPage /> },
  { name: 'PDV Unificado', path: '/pdv', element: <PDVPage /> },
  { name: 'Relatórios Gerenciais', path: '/relatorios', element: <RelatoriosPage /> },
  { name: 'Agenda Google', path: '/agenda', element: <AgendaPage /> },
  { name: 'Mesas', path: '/mesas', element: <MesasPage /> },
  { name: 'Cozinha', path: '/cozinha', element: <CozinhaPage /> },
  { name: 'Delivery', path: '/delivery', element: <DeliveryPage /> },
  { name: 'Lava-Jato', path: '/lavajato', element: <LavaJatoPage /> },
  { name: 'Convênios & Frotas', path: '/convenios-lavajato', element: <ConveniosLavaJatoPage /> },
  { name: 'Caixa', path: '/caixa', element: <CaixaPage /> },
  { name: 'Crediário', path: '/crediario', element: <CrediarioPage /> },
  { name: 'Fluxo de Caixa', path: '/fluxo-caixa', element: <FluxoCaixaPage /> },
  { name: 'Produtos', path: '/produtos', element: <ProdutosPage /> },
  { name: 'Serviços', path: '/servicos', element: <ServicosPage /> },
  { name: 'Clientes', path: '/clientes', element: <ClientesPage /> },
  { name: 'Usuários', path: '/admin/usuarios', element: <AdminUsuariosPage /> },
  { name: 'Backup & Exportação', path: '/backup', element: <BackupPage /> },
  { name: 'Configurações', path: '/configuracoes', element: <ConfigPage /> },
  { name: 'Funcionários', path: '/funcionarios', element: <FuncionariosPage /> },
  { name: 'Reservas', path: '/reservas', element: <ReservasPage /> },
  { name: 'Agendamentos LJ', path: '/agendamentos-lavajato', element: <AgendamentosLavaJatoPage /> },
];
