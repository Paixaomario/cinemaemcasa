'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { BUILD_ID, limparCachesEAtualizar } from '@/lib/manutencao';

// Auto-manutenção a cada abertura do app/site:
//  1) registra o service worker com a versão do build (versão nova = worker novo, sem cache velho);
//  2) se a versão do site mudou desde a última abertura, limpa o cache de arquivos e recarrega UMA vez;
//  3) pede ao navegador para procurar atualização ao abrir e sempre que o app volta ao primeiro plano.
// Não apaga login, perfil, preferências nem progresso. Uma recarga por versão nova (nunca em laço).
export function AutoManutencao() {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    let recarregando = false;
    (async () => {
      try {
        const anterior = localStorage.getItem('cec-build');
        if (anterior && anterior !== BUILD_ID && !sessionStorage.getItem('cec-recarregado-' + BUILD_ID)) {
          sessionStorage.setItem('cec-recarregado-' + BUILD_ID, '1');
          localStorage.setItem('cec-build', BUILD_ID);
          recarregando = true;
          await limparCachesEAtualizar();
          window.location.reload();
          return;
        }
        localStorage.setItem('cec-build', BUILD_ID);
      } catch { /* sem armazenamento: segue */ }

      if (!('serviceWorker' in navigator)) return;
      try {
        const reg = await navigator.serviceWorker.register(`/sw.js?v=${encodeURIComponent(BUILD_ID)}`, { updateViaCache: 'none' });
        reg.update().catch(() => undefined);
      } catch { /* funciona sem service worker */ }
    })();

    let saiuEm = 0;
    const aoVoltar = () => {
      if (document.visibilityState === 'hidden') { saiuEm = Date.now(); return; }
      if (document.visibilityState !== 'visible' || recarregando) return;
      // Voltou ao app depois de 2+ min: Home/Filmes/Séries sorteiam capas novas (refresh leve, sem perder login)
      if (saiuEm && Date.now() - saiuEm > 120_000 && ['/', '/filmes', '/series'].includes(window.location.pathname)) router.refresh();
      navigator.serviceWorker?.getRegistration().then((r) => r?.update().catch(() => undefined)).catch(() => undefined);
    };
    const aoMostrar = (e: PageTransitionEvent) => { if (e.persisted) window.location.reload(); }; // página restaurada do cache do navegador
    document.addEventListener('visibilitychange', aoVoltar);
    window.addEventListener('pageshow', aoMostrar);
    return () => { document.removeEventListener('visibilitychange', aoVoltar); window.removeEventListener('pageshow', aoMostrar); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  void pathname;
  return null;
}
