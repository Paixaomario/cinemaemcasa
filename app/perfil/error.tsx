'use client';

import * as Sentry from '@sentry/nextjs';
import { registrarErroCliente } from '@/lib/erroCliente';
import { useEffect } from 'react';
import { limparCachesEAtualizar } from '@/lib/manutencao';
import { supabaseBrowser } from '@/lib/supabase/client';

// Erro na tela de perfis: mostra o motivo (para corrigir de verdade), e os botões FUNCIONAM:
// recarregar limpa o cache do aparelho; "Sair e entrar de novo" refaz a sessão.
export default function ErroPerfil({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => { Sentry.captureException(error); registrarErroCliente('perfil', error); }, [error]);
  const recarregar = () => { limparCachesEAtualizar().finally(() => window.location.reload()); };
  const sair = async () => {
    try { await supabaseBrowser.auth.signOut(); } catch { /* ok */ }
    try { localStorage.removeItem('perfil_ativo_v2'); } catch { /* ok */ }
    window.location.assign('/login');
  };
  return (
    <main className="min-h-screen flex items-center justify-center px-6 text-center bg-black">
      <div role="alert" className="max-w-sm">
        <h1 className="text-lg font-medium mb-2">Não foi possível abrir os perfis</h1>
        <p className="text-sm text-white/70 mb-5">Toque em recarregar. Se continuar, saia e entre de novo.</p>
        <div className="flex flex-col gap-2">
          <button type="button" onClick={recarregar} className="focusable bg-white text-black text-sm font-bold rounded-card px-5 py-3">Recarregar</button>
          <button type="button" onClick={sair} className="focusable bg-white/10 text-white text-sm rounded-card px-5 py-3">Sair e entrar de novo</button>
        </div>
        <p className="mt-5 text-[0.6875rem] text-white/40 break-words">Detalhe técnico: {String(error?.message || 'erro desconhecido').slice(0, 160)}{error?.digest ? ` · ${error.digest}` : ''}</p>
      </div>
    </main>
  );
}
