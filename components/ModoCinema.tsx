'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

// Navegadores (computador e celular, menos TV e app instalado): o sistema abre em TELA CHEIA, como num cinema,
// e CONTINUA assim depois de sair de qualquer filme/episódio. O navegador só permite tela cheia depois de um
// gesto (clique/toque/tecla): por isso entra no primeiro gesto; ao sair do player tenta na hora (o clique de
// "voltar" ainda vale como gesto) e, se o navegador recusar, entra no próximo toque.
// Esc fora do player = a pessoa não quer: respeita até reabrir o navegador. Dá para desligar em
// "Tamanho do texto → Tela cheia automática". Não mexe no Player (ele usa a mesma tela cheia do documento).
function permitido(): boolean {
  try {
    if (localStorage.getItem('cec-sem-cinema') === '1') return false;
    if (sessionStorage.getItem('cec-cinema-recusado') === '1') return false;
  } catch { /* ok */ }
  const el = document.documentElement;
  if (el.hasAttribute('data-tv')) return false;
  if (/web0s|webos|smart-?tv|tizen|hbbtv|netcast|googletv|android ?tv|aft[a-z]|bravia|viera|roku|crkey|playstation|xbox|nintendo/i.test(navigator.userAgent)) return false;
  try {
    if (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches) return false; // app instalado já é tela cheia
  } catch { /* ok */ }
  return typeof el.requestFullscreen === 'function';
}

let saiuDoPlayerEm = 0;

export function ModoCinema() {
  const pathname = usePathname() || '';
  const anterior = useRef(pathname);
  const noPlayer = pathname.includes('/assistir');

  const entrar = () => {
    if (!permitido() || document.fullscreenElement || location.pathname.includes('/assistir')) return;
    try { document.documentElement.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions).catch(() => undefined); } catch { /* ok */ }
  };

  // Gesto → entra (fica armado enquanto não estiver em tela cheia).
  useEffect(() => {
    const aoGesto = () => { if (!document.fullscreenElement) entrar(); };
    const ev = ['pointerdown', 'keydown'] as const;
    ev.forEach((e) => window.addEventListener(e, aoGesto, true));
    const aoMudar = () => {
      if (!document.fullscreenElement && Date.now() - saiuDoPlayerEm < 3000) {
        // o próprio player saiu da tela cheia ao fechar: volta (se o navegador recusar, entra no próximo toque)
        setTimeout(entrar, 120);
        return;
      }
      if (!document.fullscreenElement && !location.pathname.includes('/assistir')) {
        // saiu da tela cheia fora do player: foi a pessoa (Esc) → respeita
        try { sessionStorage.setItem('cec-cinema-recusado', '1'); } catch { /* ok */ }
      }
    };
    document.addEventListener('fullscreenchange', aoMudar);
    return () => { ev.forEach((e) => window.removeEventListener(e, aoGesto, true)); document.removeEventListener('fullscreenchange', aoMudar); };
  }, []);

  // Saiu do player: volta à tela cheia (o clique de "voltar" ainda vale como gesto).
  useEffect(() => {
    if (anterior.current.includes('/assistir') && !noPlayer) {
      saiuDoPlayerEm = Date.now();
      setTimeout(entrar, 50);
      setTimeout(entrar, 600);
    }
    anterior.current = pathname;
  }, [pathname, noPlayer]);

  return null;
}
