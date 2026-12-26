'use client';

import * as Sentry from '@sentry/nextjs';
import { registrarErroCliente } from '@/lib/erroCliente';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { limparCachesEAtualizar } from '@/lib/manutencao';

// Erro dentro de uma página: mantém o menu e oferece saídas claras (em vez de tela branca).
// "Tentar novamente" pede os dados de novo ao servidor (router.refresh) e refaz a tela; na 2ª falha
// limpa o cache do aparelho e recarrega — resolve versão antiga do site guardada no aparelho.
export default function ErroPagina({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [tentativas, setTentativas] = useState(0);

  useEffect(() => {
    Sentry.captureException(error);
    registrarErroCliente('pagina', error);
    // Versão antiga do site no aparelho (arquivo que não existe mais): limpa e recarrega 1 vez, sozinho.
    const msg = String(error?.message || '');
    if (/ChunkLoadError|Loading chunk|Failed to fetch dynamically|Importing a module script failed|error loading dynamically|Connection closed|Error in input stream|Failed to fetch RSC/i.test(msg)) {
      try {
        if (!sessionStorage.getItem('cec-recarga-chunk')) {
          sessionStorage.setItem('cec-recarga-chunk', '1');
          limparCachesEAtualizar().finally(() => window.location.reload());
        }
      } catch { /* ok */ }
    }
  }, [error]);

  const tentar = () => {
    const n = tentativas + 1;
    setTentativas(n);
    if (n >= 2) {
      limparCachesEAtualizar().finally(() => window.location.reload());
      return;
    }
    iniciar(() => {
      router.refresh();
      reset();
    });
  };

  return (
    <main className="min-h-[70vh] flex items-center justify-center px-6 text-center">
      <div role="alert" className="max-w-sm">
        <i className="ti ti-mood-sad text-5xl text-white/60 block mb-3" aria-hidden="true" />
        <h1 className="text-lg font-medium mb-1">Não conseguimos carregar esta página</h1>
        <p className="text-sm text-white/70 mb-5">
          {tentativas >= 1 ? 'Vamos limpar o armazenamento do aparelho e recarregar.' : 'Pode ser uma falha rápida de conexão. Tente de novo; se continuar, volte ao início.'}
        </p>
        <p className="text-[0.6875rem] text-white/40 mb-3 break-words">Detalhe técnico: {String(error?.message || 'erro').slice(0, 140)}{error?.digest ? ` · ${error.digest}` : ''}</p>
        <div className="flex flex-col gap-2">
          <button onClick={tentar} disabled={pendente} className="focusable bg-accent text-white text-sm font-medium rounded-card px-5 py-2.5 disabled:opacity-60">
            {pendente ? 'Carregando…' : tentativas >= 1 ? 'Limpar e recarregar' : 'Tentar novamente'}
          </button>
          <Link href="/" className="focusable text-sm text-white/80 underline py-2">
            Ir para o início
          </Link>
        </div>
      </div>
    </main>
  );
}
