import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/db/supabase';

export interface ParcelaAlert {
  id: string;
  numero: number;
  valor: number;
  vencimento: string;
  cliente_nome: string;
  crediario_descricao: string;
  diasAtraso: number;
  tipo: 'vencida' | 'proxima';
}

export function useParcelaAlerts() {
  const [alerts, setAlerts] = useState<ParcelaAlert[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    const hoje = new Date().toISOString().split('T')[0];
    const proxSemana = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    // Buscar parcelas vencidas (vencimento < hoje, status = pendente)
    const { data: vencidas } = await supabase
      .from('crediario_parcelas')
      .select('id,numero,valor,vencimento,status,crediario:crediario_id(cliente_nome,descricao)')
      .eq('status', 'pendente')
      .lt('vencimento', hoje)
      .order('vencimento', { ascending: true });

    // Buscar parcelas próximas (vencimento entre hoje e próxima semana, status = pendente)
    const { data: proximas } = await supabase
      .from('crediario_parcelas')
      .select('id,numero,valor,vencimento,status,crediario:crediario_id(cliente_nome,descricao)')
      .eq('status', 'pendente')
      .gte('vencimento', hoje)
      .lte('vencimento', proxSemana)
      .order('vencimento', { ascending: true });

    const parse = (arr: typeof vencidas, tipo: ParcelaAlert['tipo']) =>
      (arr ?? []).map((p: Record<string, unknown>) => {
        const cred = (p.crediario ?? {}) as { cliente_nome?: string; descricao?: string };
        const venc = p.vencimento as string;
        const dias =
          tipo === 'vencida'
            ? Math.floor((Date.now() - new Date(venc + 'T00:00:00').getTime()) / (24 * 60 * 60 * 1000))
            : Math.ceil((new Date(venc + 'T00:00:00').getTime() - Date.now()) / (24 * 60 * 60 * 1000));
        return {
          id: p.id as string,
          numero: p.numero as number,
          valor: p.valor as number,
          vencimento: venc,
          cliente_nome: cred.cliente_nome ?? '—',
          crediario_descricao: cred.descricao ?? '—',
          diasAtraso: dias,
          tipo,
        };
      });

    const all = [...parse(vencidas, 'vencida'), ...parse(proximas, 'proxima')];
    setAlerts(all);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  const vencidas = alerts.filter((a) => a.tipo === 'vencida');
  const proximas = alerts.filter((a) => a.tipo === 'proxima');
  const total = alerts.length;

  return { alerts, vencidas, proximas, total, loading, refresh: fetchAlerts };
}
