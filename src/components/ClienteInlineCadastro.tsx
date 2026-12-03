import { useState } from 'react';
import { supabase } from '@/db/supabase';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import { UserPlus, Check, Loader2 } from 'lucide-react';
import type { Cliente } from '@/types/types';

interface ClienteInlineCadastroProps {
  onClienteCriado: (cliente: Cliente) => void;
  prefillNome?: string;
}

export default function ClienteInlineCadastro({ onClienteCriado, prefillNome = '' }: ClienteInlineCadastroProps) {
  const [nome, setNome] = useState(prefillNome);
  const [telefone, setTelefone] = useState('');
  const [email, setEmail] = useState('');
  const [endereco, setEndereco] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [criado, setCriado] = useState(false);

  const handleSalvar = async () => {
    if (!nome.trim()) { toast.error('Nome é obrigatório'); return; }
    if (!telefone.trim()) { toast.error('Telefone é obrigatório'); return; }

    setSalvando(true);
    const { data, error } = await supabase
      .from('clientes')
      .insert({
        nome: nome.trim(),
        telefone: telefone.trim() || null,
        email: email.trim() || null,
        endereco: endereco.trim() || null,
      })
      .select()
      .single();

    if (error) {
      toast.error('Erro ao cadastrar cliente');
      setSalvando(false);
      return;
    }

    const novo: Cliente = {
      id: data.id,
      nome: data.nome,
      telefone: data.telefone,
      email: data.email,
      endereco: data.endereco,
      bairro: data.bairro,
      cidade: data.cidade,
      observacao: data.observacao,
      pontos: data.pontos ?? 0,
      pontos_acumulados: data.pontos_acumulados ?? 0,
      created_at: data.created_at,
      updated_at: data.updated_at,
    };

    setCriado(true);
    setSalvando(false);
    toast.success(`Cliente ${novo.nome} cadastrado!`);
    onClienteCriado(novo);
  };

  if (criado) {
    return (
      <div className="flex items-center gap-2 p-3 rounded-lg bg-success/10 border border-success/30 text-success text-sm">
        <Check className="w-4 h-4 shrink-0" />
        <span>Cliente cadastrado com sucesso</span>
      </div>
    );
  }

  return (
    <div className="space-y-3 p-3 rounded-lg border border-border bg-muted/30">
      <div className="flex items-center gap-2 text-sm font-medium text-foreground">
        <UserPlus className="w-4 h-4 text-primary" />
        Cadastrar novo cliente
      </div>
      <div className="space-y-2.5">
        <div className="space-y-1">
          <Label className="text-xs">Nome *</Label>
          <Input
            value={nome}
            onChange={e => setNome(e.target.value)}
            placeholder="Nome do cliente"
            className="h-8 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Telefone *</Label>
          <Input
            value={telefone}
            onChange={e => setTelefone(e.target.value)}
            placeholder="(00) 00000-0000"
            className="h-8 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Email</Label>
          <Input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="email@exemplo.com"
            className="h-8 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Endereço</Label>
          <Input
            value={endereco}
            onChange={e => setEndereco(e.target.value)}
            placeholder="Rua, número, bairro"
            className="h-8 text-xs"
          />
        </div>
        <Button
          type="button"
          size="sm"
          className="w-full h-8 text-xs"
          onClick={handleSalvar}
          disabled={salvando || !nome.trim() || !telefone.trim()}
        >
          {salvando ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <UserPlus className="w-3.5 h-3.5 mr-1" />}
          Cadastrar cliente
        </Button>
      </div>
    </div>
  );
}
