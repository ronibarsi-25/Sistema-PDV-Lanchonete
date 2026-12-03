import { useState, useEffect, useCallback } from 'react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

// Armazena o evento no nível de módulo para não perder o disparo caso ocorra antes da montagem
let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    globalDeferredPrompt = e as BeforeInstallPromptEvent;
  });

  window.addEventListener('appinstalled', () => {
    globalDeferredPrompt = null;
  });
}

/**
 * Hook para controlar o prompt de instalação PWA.
 * Retorna:
 *   - isInstallable: true quando o navegador disparou o beforeinstallprompt
 *   - isInstalled: true quando já está rodando como PWA standalone
 *   - install(): mostra o prompt nativo e aguarda a resposta
 */
export function usePWAInstall() {
  const [isInstallable, setIsInstallable] = useState<boolean>(() => !!globalDeferredPrompt);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return typeof window.matchMedia === 'function'
      ? window.matchMedia('(display-mode: standalone)').matches
      : false;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Se já foi capturado antes da montagem do componente, reflete no estado
    if (globalDeferredPrompt) {
      setIsInstallable(true);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      globalDeferredPrompt = e as BeforeInstallPromptEvent;
      setIsInstallable(true);
    };

    const handleAppInstalled = () => {
      globalDeferredPrompt = null;
      setIsInstallable(false);
      setIsInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    let handleMediaChange: ((e: MediaQueryListEvent) => void) | null = null;
    let mq: MediaQueryList | null = null;

    try {
      if (typeof window.matchMedia === 'function') {
        mq = window.matchMedia('(display-mode: standalone)');
        setIsInstalled(mq.matches);
        handleMediaChange = (e: MediaQueryListEvent) => {
          setIsInstalled(e.matches);
        };
        mq.addEventListener('change', handleMediaChange);
      }
    } catch {
      // Fallback para navegadores legados
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      if (mq && handleMediaChange) {
        mq.removeEventListener('change', handleMediaChange);
      }
    };
  }, []);

  const install = useCallback(async () => {
    if (!globalDeferredPrompt) return false;
    try {
      await globalDeferredPrompt.prompt();
      const { outcome } = await globalDeferredPrompt.userChoice;
      if (outcome === 'accepted') {
        globalDeferredPrompt = null;
        setIsInstallable(false);
      }
      return outcome === 'accepted';
    } catch {
      return false;
    }
  }, []);

  return { isInstallable, isInstalled, install };
}
