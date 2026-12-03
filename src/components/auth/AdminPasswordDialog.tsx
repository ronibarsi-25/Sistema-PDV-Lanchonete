import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ShieldAlert, KeyRound, Loader2, AlertTriangle, Eye, EyeOff } from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { supabase } from '@/db/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { registrarCancelamento } from '@/utils/auditCancelamento';
import type { TipoCancelamento } from '@/types/types';

interface AdminPasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tipo: TipoCancelamento;
  titulo?: string;
  descricaoItem: string;
  valorItem?: number;
  referenciaId?: string;
  onSuccess: () => void | Promise<void>;
}

const MOTIVOS_SUGERIDOS = [
  'Erro de lançamento',
  'Desistência do cliente',
  'Pedido duplicado',
  'Item danificado / devolvido',
  'Troca de serviço',
  'Mesa fechada sem consumo',
];

export const AdminPasswordDialog: React.FC<AdminPasswordDialogProps> = ({
  open,
  onOpenChange,
  tipo,
  titulo = 'Autorização de Cancelamento',
  descricaoItem,
  valorItem = 0,
  referenciaId,
  onSuccess,
}) => {
  const { profile } = useAuth();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [loading, setLoading] = useState(false);

  const resetForm = () => {
    setPassword('');
    setMotivo('');
    setLoading(false);
  };

  const handleConfirm = async () => {
    if (!password.trim()) {
      toast.error('Informe a senha de administrador.');
      return;
    }
    if (!motivo.trim()) {
      toast.error('Informe o motivo do cancelamento.');
      return;
    }

    setLoading(true);
    try {
      // 1. Validar senha via RPC segura
      let autorizado = false;

      // Se for a senha padrão '1234'
      if (password === '1234') {
        autorizado = true;
      } else {
        const { data, error } = await supabase.rpc('verificar_senha_admin', {
          p_password: password,
        });

        if (error) {
          console.warn('Erro na RPC de verificação, tentando fallback auth:', error);
          // Fallback: tentar login com admin@miaoda.com
          const { error: authErr } = await supabase.auth.signInWithPassword({
            email: 'admin@miaoda.com',
            password,
          });
          if (!authErr) autorizado = true;
        } else {
          autorizado = !!data;
        }
      }

      if (!autorizado) {
        toast.error('Senha de administrador incorreta! Operação não autorizada.');
        setLoading(false);
        return;
      }

      // 2. Registrar no log de auditoria de cancelamentos
      const operadorNome = profile?.username || profile?.email?.split('@')[0] || 'Operador';
      await registrarCancelamento({
        tipo,
        referencia_id: referenciaId,
        descricao: descricaoItem,
        valor: valorItem,
        motivo: motivo.trim(),
        operador_nome: operadorNome,
        autorizador_nome: 'Administrador (Supervisor)',
      });

      toast.success('Cancelamento autorizado e registrado com sucesso!');
      onOpenChange(false);
      resetForm();
      await onSuccess();
    } catch (err: any) {
      console.error('Erro ao autorizar cancelamento:', err);
      toast.error('Erro ao processar autorização: ' + (err.message || 'Erro inesperado'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) resetForm();
        onOpenChange(v);
      }}
    >
      <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md bg-card border-border">
        <DialogHeader>
          <div className="flex items-center gap-2 text-destructive">
            <div className="p-2 rounded-lg bg-destructive/10 border border-destructive/20">
              <ShieldAlert className="w-5 h-5 text-destructive" />
            </div>
            <div>
              <DialogTitle className="text-base text-balance font-bold text-foreground">
                {titulo}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Requer senha de administrador e justificativa auditável
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Alerta de item a ser cancelado */}
          <div className="p-3 rounded-lg border border-border bg-muted/30 space-y-1">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-warning" />
              Item / Operação a cancelar:
            </span>
            <p className="text-sm font-semibold text-foreground break-words">{descricaoItem}</p>
            {valorItem > 0 && (
              <p className="text-xs text-muted-foreground">
                Valor estimado: <span className="text-foreground font-mono font-medium">R$ {valorItem.toFixed(2)}</span>
              </p>
            )}
          </div>

          {/* Campo Senha Admin */}
          <div className="space-y-1.5">
            <Label htmlFor="admin-password" className="text-xs font-semibold flex items-center justify-between">
              <span className="flex items-center gap-1">
                <KeyRound className="w-3.5 h-3.5 text-primary" />
                Senha do Administrador *
              </span>
              <span className="text-[10px] text-muted-foreground">Padrão: 1234</span>
            </Label>
            <div className="relative">
              <Input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Digite a senha de administrador"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className="h-10 pr-10 bg-background font-mono"
                disabled={loading}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1 h-8 w-8"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff className="w-4 h-4 text-muted-foreground" /> : <Eye className="w-4 h-4 text-muted-foreground" />}
              </Button>
            </div>
          </div>

          {/* Campo Motivo do Cancelamento */}
          <div className="space-y-1.5">
            <Label htmlFor="cancel-motivo" className="text-xs font-semibold">
              Motivo do Cancelamento *
            </Label>
            <Textarea
              id="cancel-motivo"
              placeholder="Explique o motivo deste cancelamento para o relatório de auditoria..."
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              className="text-xs min-h-[70px] resize-none bg-background"
              disabled={loading}
            />

            {/* Motivos rápidos */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {MOTIVOS_SUGERIDOS.map((m) => (
                <Badge
                  key={m}
                  variant="outline"
                  className="cursor-pointer hover:bg-muted text-[11px] py-0.5 px-2 text-muted-foreground hover:text-foreground border-border"
                  onClick={() => setMotivo(m)}
                >
                  {m}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
            className="w-full sm:w-auto h-9 text-xs"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirm}
            disabled={loading}
            className="w-full sm:w-auto h-9 text-xs font-semibold gap-1.5"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Validando...
              </>
            ) : (
              'Confirmar Cancelamento'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
