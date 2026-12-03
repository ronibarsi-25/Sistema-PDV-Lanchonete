import { supabase } from '@/db/supabase';
import type { TipoCancelamento } from '@/types/types';

export interface RegistrarCancelamentoParams {
  tipo: TipoCancelamento;
  referencia_id?: string | null;
  descricao: string;
  valor: number;
  motivo: string;
  operador_nome?: string;
  autorizador_nome?: string;
}

export async function registrarCancelamento(params: RegistrarCancelamentoParams) {
  try {
    const { data, error } = await supabase.from('cancelamentos_log').insert([{
      tipo: params.tipo,
      referencia_id: params.referencia_id ?? null,
      descricao: params.descricao,
      valor: params.valor,
      motivo: params.motivo,
      operador_nome: params.operador_nome || 'Operador',
      autorizador_nome: params.autorizador_nome || 'Administrador',
    }]).select();

    if (error) {
      console.error('Erro ao registrar cancelamento no log:', error);
      return { success: false, error };
    }
    return { success: true, data };
  } catch (err) {
    console.error('Exceção ao registrar cancelamento:', err);
    return { success: false, error: err };
  }
}
