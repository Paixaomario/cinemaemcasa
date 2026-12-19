'use client';

import * as Sentry from '@sentry/nextjs';
import Link from 'next/link';
import { useEffect } from 'react';

// Erro dentro de uma página: mantém o menu e oferece saídas claras (em vez de tela branca).
export default function ErroPagina({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <main className="min-h-[70vh] flex items-center justify-center px-6 text-center">
      <div role="alert" className="max-w-sm">
        <i className="ti ti-mood-sad text-5xl text-white/60 block mb-3" aria-hidden="true" />
        <h1 className="text-lg font-medium mb-1">Não conseguimos carregar esta página</h1>
        <p className="text-sm text-white/70 mb-5">Pode ser uma falha rápida de conexão. Tente de novo; se continuar, volte ao início.</p>
        <div className="flex flex-col gap-2">
          <button onClick={reset} className="focusable bg-accent text-white text-sm font-medium rounded-card px-5 py-2.5">
            Tentar novamente
          </button>
          <Link href="/" className="focusable text-sm text-white/80 underline py-2">
            Ir para o início
          </Link>
        </div>
      </div>
    </main>
  );
}
