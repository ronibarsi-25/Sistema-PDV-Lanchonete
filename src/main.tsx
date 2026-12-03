import React from 'react';
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { AppWrapper } from "./components/common/PageMeta.tsx";

createRoot(document.getElementById("root")!).render(
  <AppWrapper>
    <App />
  </AppWrapper>
);

/* ── Registro do Service Worker (PWA) ── */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then(reg => {
        console.info('[PWA] Service Worker registrado:', reg.scope);

        /* Notifica se há nova versão disponível */
        reg.addEventListener('updatefound', () => {
          const newSW = reg.installing;
          if (!newSW) return;
          newSW.addEventListener('statechange', () => {
            if (newSW.state === 'installed' && navigator.serviceWorker.controller) {
              console.info('[PWA] Nova versão disponível — recarregue para atualizar.');
            }
          });
        });
      })
      .catch(err => console.warn('[PWA] Erro ao registrar SW:', err));
  });
}
