'use client';

import { useEffect } from 'react';

// Computador (mouse + tela grande): no primeiro toque/tecla do dia entra em TELA CHEIA, sem barra do navegador,
// como num cinema. O navegador só permite tela cheia depois de um gesto do usuário, por isso é "no primeiro clique".
// Esc sai (e não insiste de novo até reabrir). Dá para desligar em "Tamanho do texto → Tela cheia automática".
// Não interfere no Player: ele usa o mesmo modo de tela cheia do documento (lib/telaCheia.ts).
export function ModoCinema() {
  useEffect(() => {
    try {
      if (localStorage.getItem('cec-sem-cinema') === '1') return;
      if (sessionStorage.getItem('cec-cinema-recusado') === '1') return;
    } catch { /* ok */ }
    const pc = window.matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)').matches;
    if (!pc || document.documentElement.hasAttribute('data-tv')) return;
    if (/web0s|webos|smart-?tv|tizen|hbbtv|aft[a-z]|bravia/i.test(navigator.userAgent)) return;
    if (document.fullscreenElement || !document.documentElement.requestFullscreen) return;

    let feito = false;
    const entrar = () => {
      if (feito) return;
      feito = true;
      remover();
      try { document.documentElement.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions).catch(() => undefined); } catch { /* ok */ }
    };
    // Esc (saiu da tela cheia): respeita a escolha até a próxima abertura do navegador.
    const aoMudar = () => {
      if (!document.fullscreenElement && feito && !location.pathname.includes('/assistir')) {
        try { sessionStorage.setItem('cec-cinema-recusado', '1'); } catch { /* ok */ }
      }
    };
    const ev = ['pointerdown', 'keydown'] as const;
    const remover = () => ev.forEach((e) => window.removeEventListener(e, entrar, true));
    ev.forEach((e) => window.addEventListener(e, entrar, true));
    document.addEventListener('fullscreenchange', aoMudar);
    return () => { remover(); document.removeEventListener('fullscreenchange', aoMudar); };
  }, []);
  return null;
}
