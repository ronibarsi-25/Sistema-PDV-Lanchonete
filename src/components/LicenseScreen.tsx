import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Copy, KeyRound, Loader2, Monitor, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { activateLicense, getHardwareId } from '@/lib/license';

interface LicenseScreenProps {
  initialMessage?: string;
  initialSerial?: string;
  onActivated: () => void;
}

export const LicenseScreen: React.FC<LicenseScreenProps> = ({ initialMessage, initialSerial, onActivated }) => {
  const [serial, setSerial] = useState(initialSerial || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialMessage || '');
  const [hardwareId, setHardwareId] = useState('');
  const [hardwareError, setHardwareError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;

    getHardwareId()
      .then((id) => {
        if (active) setHardwareId(id);
      })
      .catch(() => {
        if (active) setHardwareError('Não foi possível identificar este computador.');
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (initialMessage) setError(initialMessage);
  }, [initialMessage]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const key = serial.trim();

    if (!key) {
      setError('Informe a chave serial para ativar o sistema.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const id = hardwareId || (await getHardwareId());
      const result = await activateLicense(key, id);

      if (result.ok) {
        onActivated();
        return;
      }

      setError(result.message);
    } catch {
      setError('Não foi possível identificar este computador. Reinicie o aplicativo e tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!hardwareId || !navigator.clipboard) return;

    try {
      await navigator.clipboard.writeText(hardwareId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Não foi possível copiar o ID. Selecione o texto manualmente.');
    }
  };

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-background px-4 py-10">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute -bottom-40 -right-24 h-96 w-96 rounded-full bg-primary/5 blur-3xl" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            PDV Lanchonete &amp; Lava-Jato
          </p>
          <h1 className="mt-2 text-xl font-bold tracking-tight text-foreground text-balance md:text-2xl">
            Ativação do Sistema
          </h1>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground text-pretty">
            Informe a chave serial fornecida na compra. A licença é válida por 1 ano e fica vinculada a este
            computador.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-xl">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="license-serial" className="text-sm font-medium text-foreground">
                Chave serial
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="license-serial"
                  value={serial}
                  onChange={(event) => setSerial(event.target.value.toUpperCase())}
                  placeholder="LAVA-XXXX-XXXX-XXXX"
                  className="h-11 pl-9 font-mono tracking-wider"
                  autoComplete="off"
                  spellCheck={false}
                  disabled={loading}
                />
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="text-pretty">{error}</span>
              </div>
            ) : null}

            <Button type="submit" className="h-11 w-full" disabled={loading || !serial.trim()}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Validando licença...
                </>
              ) : (
                <>
                  <ShieldCheck className="mr-2 h-4 w-4" />
                  Ativar Licença
                </>
              )}
            </Button>
          </form>

          <div className="mt-5 flex items-start gap-2 rounded-lg bg-muted/60 p-3">
            <Monitor className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-foreground">ID da máquina</p>
              <p className="mt-0.5 break-all font-mono text-xs leading-relaxed text-muted-foreground">
                {hardwareId || (hardwareError ? 'Indisponível' : 'Obtendo...')}
              </p>
              <p className="mt-1 text-xs text-muted-foreground text-pretty">
                Envie este código ao suporte caso precise trocar de computador.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={handleCopy}
              disabled={!hardwareId}
              aria-label="Copiar ID da máquina"
            >
              {copied ? <CheckCircle2 className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground text-pretty">
          Licença anual com trava de hardware. Em caso de dúvidas, entre em contato com o suporte.
        </p>
      </div>
    </div>
  );
};
