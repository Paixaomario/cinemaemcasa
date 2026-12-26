'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';
import { registrarErroCliente } from '@/lib/erroCliente';

// Última rede de segurança (erro no layout do site). Registra o erro, mostra o motivo e,
// na 1ª vez, limpa o cache do aparelho e recarrega sozinho (versão antiga guardada é a causa mais comum).
// Estilos inline: aqui o CSS do site pode nem ter carregado.
export default function GlobalError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    try { Sentry.captureException(error); } catch { /* ok */ }
    registrarErroCliente('global', error);
    try {
      if (!sessionStorage.getItem('cec-recarga-global')) {
        sessionStorage.setItem('cec-recarga-global', '1');
        (async () => {
          try {
            if ('caches' in window) { const n = await caches.keys(); await Promise.all(n.map((x) => caches.delete(x))); }
            if ('serviceWorker' in navigator) { const r = await navigator.serviceWorker.getRegistrations(); await Promise.all(r.map((x) => x.update().catch(() => undefined))); }
          } catch { /* ok */ }
          window.location.reload();
        })();
      }
    } catch { /* ok */ }
  }, [error]);

  const recarregar = () => { try { sessionStorage.removeItem('cec-recarga-global'); } catch { /* ok */ } window.location.assign('/'); };

  return (
    <html lang="pt-BR">
      <body style={{ background: '#000', color: '#fff', margin: 0, fontFamily: 'system-ui, sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div style={{ textAlign: 'center', padding: '0 24px', maxWidth: 420 }}>
          <p style={{ fontSize: 18, fontWeight: 500, margin: '0 0 8px' }}>Algo deu errado</p>
          <p style={{ fontSize: 14, color: '#9ca3af', margin: '0 0 16px' }}>O erro já foi registrado. Você pode tentar de novo.</p>
          <p style={{ fontSize: 11, color: '#6b7280', margin: '0 0 16px', wordBreak: 'break-word' }}>
            Detalhe técnico: {String(error?.message || 'erro').slice(0, 140)}{error?.digest ? ` · ${error.digest}` : ''}
          </p>
          <button onClick={reset} style={{ background: '#1D4E7A', color: '#fff', border: 0, borderRadius: 12, padding: '10px 20px', fontSize: 14, marginRight: 8 }}>Tentar novamente</button>
          <button onClick={recarregar} style={{ background: 'rgba(255,255,255,.1)', color: '#fff', border: 0, borderRadius: 12, padding: '10px 20px', fontSize: 14 }}>Ir para o início</button>
        </div>
      </body>
    </html>
  );
}
