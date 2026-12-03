import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { LicenseScreen } from '@/components/LicenseScreen';
import { getHardwareId, getSavedLicense, validateLicense } from '@/lib/license';

type GateStatus = 'checking' | 'blocked' | 'allowed';

interface LicenseGateProps {
  children: React.ReactNode;
}

export const LicenseGate: React.FC<LicenseGateProps> = ({ children }) => {
  const [status, setStatus] = useState<GateStatus>(() => (getSavedLicense().key ? 'checking' : 'blocked'));
  const [message, setMessage] = useState('');
  const checkedRef = useRef(false);

  const checkLicense = useCallback(async () => {
    const { key } = getSavedLicense();

    if (!key) {
      setStatus('blocked');
      return;
    }

    setStatus('checking');

    try {
      const hardwareId = await getHardwareId();
      const result = await validateLicense(key, hardwareId);

      if (result.ok) {
        setMessage('');
        setStatus('allowed');
        return;
      }

      setMessage(result.message);
      setStatus('blocked');
    } catch {
      setMessage('Não foi possível identificar este computador. Reinicie o aplicativo e tente novamente.');
      setStatus('blocked');
    }
  }, []);

  useEffect(() => {
    if (checkedRef.current) return;
    checkedRef.current = true;
    void checkLicense();
  }, [checkLicense]);

  if (status === 'allowed') {
    return <>{children}</>;
  }

  if (status === 'checking') {
    return (
      <div className="flex min-h-screen w-full flex-col items-center justify-center gap-4 bg-background px-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
          <ShieldCheck className="h-7 w-7" />
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Verificando licença...
        </div>
      </div>
    );
  }

  return (
    <LicenseScreen
      initialMessage={message}
      initialSerial={getSavedLicense().key ?? ''}
      onActivated={() => setStatus('allowed')}
    />
  );
};
