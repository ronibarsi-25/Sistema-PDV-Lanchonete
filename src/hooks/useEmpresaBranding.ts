import { useEffect, useState } from 'react';
import { supabase } from '@/db/supabase';

export interface EmpresaBranding {
  nomeFantasia: string | null;
  logoUrl: string | null;
}

const EMPTY: EmpresaBranding = { nomeFantasia: null, logoUrl: null };

export const EMPRESA_BRANDING_EVENT = 'empresa-branding-updated';

export function useEmpresaBranding() {
  const [branding, setBranding] = useState<EmpresaBranding>(EMPTY);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const { data } = await supabase
        .from('empresa_publica')
        .select('nome_fantasia, logo_url')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!active) return;
      if (data) {
        setBranding({
          nomeFantasia: data.nome_fantasia ?? null,
          logoUrl: data.logo_url ?? null,
        });
      }
    };

    load();
    const handler = () => load();
    window.addEventListener(EMPRESA_BRANDING_EVENT, handler);

    return () => {
      active = false;
      window.removeEventListener(EMPRESA_BRANDING_EVENT, handler);
    };
  }, []);

  return branding;
}
