import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from '@/components/ui/sonner';
import { UtensilsCrossed, Eye, EyeOff, Car } from 'lucide-react';
import { useEmpresaBranding } from '@/hooks/useEmpresaBranding';

const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { signInWithUsername } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [agreed, setAgreed] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreed) {
      toast.error('Você precisa aceitar os termos de uso para continuar.');
      return;
    }
    if (!username.trim() || !password.trim()) {
      toast.error('Preencha usuário e senha.');
      return;
    }
    setLoading(true);
    const { error } = await signInWithUsername(username.trim(), password);
    if (error) {
      toast.error('Usuário ou senha incorretos. Tente novamente.');
    } else {
      toast.success('Login realizado com sucesso!');
      navigate('/dashboard');
    }
    setLoading(false);
  };

  const { nomeFantasia, logoUrl } = useEmpresaBranding();

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-muted/30 to-background p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-6">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={`Logotipo ${nomeFantasia ?? 'da empresa'}`}
              className="h-16 w-auto max-w-[220px] object-contain mb-3"
            />
          ) : (
            <div className="flex items-center justify-center gap-3 mb-3">
              <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-primary shadow-md">
                <UtensilsCrossed className="w-6 h-6 text-primary-foreground" />
              </div>
              <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-lavajato shadow-md">
                <Car className="w-6 h-6 text-lavajato-foreground" />
              </div>
            </div>
          )}
          <h1 className="text-xl font-bold text-foreground text-balance text-center">{nomeFantasia || 'Sistema PDV'}</h1>
          <p className="text-sm text-muted-foreground text-center">Lanchonete & Lava-Jato</p>
        </div>

        <Card className="shadow-lg border-border/70">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg text-balance">Entrar no sistema</CardTitle>
            <CardDescription>Use seu usuário e senha para acessar</CardDescription>
          </CardHeader>
          <form onSubmit={handleLogin}>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="username" className="text-sm font-medium">Usuário</Label>
                <Input
                  id="username"
                  placeholder="Digite seu usuário"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  autoComplete="username"
                  disabled={loading}
                  className="h-10"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-sm font-medium">Senha</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Digite sua senha"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    autoComplete="current-password"
                    disabled={loading}
                    className="h-10 pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 top-1 h-8 w-8 text-muted-foreground hover:text-foreground"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </Button>
                </div>
              </div>
              <div className="flex items-start gap-2 pt-1">
                <Checkbox
                  id="terms"
                  checked={agreed}
                  onCheckedChange={v => setAgreed(!!v)}
                  className="mt-0.5"
                />
                <Label htmlFor="terms" className="text-xs text-muted-foreground font-normal cursor-pointer leading-relaxed">
                  Li e aceito os{' '}
                  <Link to="/termos" className="text-primary hover:underline font-medium">Termos de Uso</Link>
                  {' '}e a{' '}
                  <Link to="/privacidade" className="text-primary hover:underline font-medium">Política de Privacidade</Link>
                </Label>
              </div>
            </CardContent>
            <CardFooter className="flex-col gap-3">
              <Button type="submit" className="w-full h-10 font-medium shadow-sm" disabled={loading}>
                {loading ? 'Entrando...' : 'Entrar'}
              </Button>
              <div className="w-full text-center text-xs text-muted-foreground p-2.5 rounded-lg bg-muted/60 border border-border/60 leading-relaxed space-y-1">
                <p>
                  <span className="font-semibold text-foreground">Acesso padrão:</span>{' '}
                  usuário <span className="font-mono font-semibold text-foreground">admin</span> · senha{' '}
                  <span className="font-mono font-semibold text-foreground">1234</span>
                </p>
                <p>
                  Novos operadores devem ser cadastrados pelo Administrador em{' '}
                  <span className="text-primary font-medium">Configurações do Sistema</span>.
                </p>
              </div>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  );
};

export default LoginPage;
