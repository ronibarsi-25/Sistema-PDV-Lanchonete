import React, { useState } from 'react';
import { supabase } from '@/db/supabase';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/components/ui/sonner';
import { UserPlus, Eye, EyeOff, ShieldCheck, Loader2 } from 'lucide-react';
import type { UserRole } from '@/types/types';
import { TELAS_PADRAO_POR_ROLE, TELA_INICIAL_RECOMENDADA } from '@/utils/permissoesTelas';

interface CadastrarUsuarioDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

const roleOptions: { value: UserRole; label: string; desc: string }[] = [
  { value: 'caixa', label: 'Operador de Caixa / PDV', desc: 'Acesso ao PDV, abertura/fechamento de turno e vendas rápidas' },
  { value: 'admin', label: 'Administrador Geral', desc: 'Acesso total, configurações, estornos e usuários' },
  { value: 'lanchonete', label: 'Operador de Lanchonete', desc: 'Acesso a Mesas, Cozinha, Delivery e Produtos' },
  { value: 'lavajato', label: 'Operador de Lava-Jato', desc: 'Fila de lavagem e serviços veiculares' },
  { value: 'financeiro', label: 'Financeiro / Contas', desc: 'Acesso a Caixa, Crediário, Fluxo de Caixa e Relatórios' },
  { value: 'garcom', label: 'Garçom / Atendente', desc: 'Lançamento de pedidos, comandas e mesas' },
  { value: 'cozinha', label: 'Cozinha / KDS', desc: 'Visualização da fila de pedidos e preparo' },
  { value: 'user', label: 'Usuário Básico', desc: 'Consulta padrão de relatórios e painéis' },
];

export const CadastrarUsuarioDialog: React.FC<CadastrarUsuarioDialogProps> = ({
  open,
  onOpenChange,
  onSuccess,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<UserRole>('caixa');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const resetForm = () => {
    setUsername('');
    setPassword('');
    setConfirmPassword('');
    setRole('caixa');
    setEmail('');
    setPhone('');
    setShowPassword(false);
  };

  const handleCadastrar = async (e: React.FormEvent) => {
    e.preventDefault();

    const u = username.trim().toLowerCase();
    if (!u) {
      toast.error('Informe o nome de usuário.');
      return;
    }

    if (!/^[a-zA-Z0-9_]+$/.test(u)) {
      toast.error('Usuário só pode conter letras, números e sublinhado (_).');
      return;
    }

    if (password.length < 6) {
      toast.error('A senha deve ter no mínimo 6 caracteres.');
      return;
    }

    if (password !== confirmPassword) {
      toast.error('A confirmação de senha não confere.');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('criar_novo_usuario_admin', {
        p_username: u,
        p_password: password,
        p_role: role,
        p_email: email.trim() || null,
        p_phone: phone.trim() || null,
      });

      if (error) throw error;

      const res = data as { success: boolean; message: string };
      if (!res.success) {
        toast.error(res.message || 'Erro ao cadastrar usuário');
        return;
      }

      // Configurar telas permitidas e tela inicial padrão da função selecionada
      const defaultTelas = TELAS_PADRAO_POR_ROLE[role] || ['/dashboard'];
      const defaultInicio = TELA_INICIAL_RECOMENDADA[role] || defaultTelas[0] || '/dashboard';
      await supabase
        .from('profiles')
        .update({
          telas_permitidas: defaultTelas,
          tela_inicial_padrao: defaultInicio,
        })
        .eq('username', u);

      toast.success(`Usuário "${u}" cadastrado com sucesso!`);
      resetForm();
      onOpenChange(false);
      onSuccess?.();
    } catch (err: any) {
      toast.error('Falha ao cadastrar: ' + (err.message || 'Erro desconhecido'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!loading) { onOpenChange(v); if (!v) resetForm(); } }}>
      <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-primary" />
            Cadastrar Novo Usuário / Operador
          </DialogTitle>
          <DialogDescription className="text-xs">
            Crie credenciais de acesso corporativo e defina o perfil de permissões deste funcionário.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleCadastrar} className="space-y-3.5 py-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Nome de Usuário (Login) *</Label>
              <Input
                placeholder="Ex: operador_joao"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loading}
                className="h-9 text-sm font-mono"
                required
              />
              <p className="text-[10px] text-muted-foreground">Somente letras, números e _</p>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Cargo / Função *</Label>
              <Select value={role} onValueChange={(v) => setRole(v as UserRole)} disabled={loading}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Selecione o cargo" />
                </SelectTrigger>
                <SelectContent>
                  {roleOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value} className="text-xs">
                      <div>
                        <span className="font-semibold">{opt.label}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Senha de Acesso *</Label>
              <div className="relative">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Mínimo 6 dígitos"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  className="h-9 text-sm pr-9"
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-9 w-9 text-muted-foreground"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </Button>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Confirmar Senha *</Label>
              <Input
                type={showPassword ? 'text' : 'password'}
                placeholder="Repita a senha"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={loading}
                className="h-9 text-sm"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 border-t">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">E-mail (Opcional)</Label>
              <Input
                type="email"
                placeholder="exemplo@empresa.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Telefone / WhatsApp (Opcional)</Label>
              <Input
                placeholder="(00) 00000-0000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={loading}
                className="h-9 text-xs font-mono"
              />
            </div>
          </div>

          <div className="p-2.5 rounded-md bg-muted/40 border text-[11px] text-muted-foreground flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
            <span>
              O usuário poderá acessar o sistema imediatamente com o usuário e senha definidos acima.
            </span>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={loading} className="gap-1.5">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
              {loading ? 'Cadastrando...' : 'Criar Usuário'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
