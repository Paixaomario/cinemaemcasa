'use client';

import { useEffect } from 'react';

// Vibração leve ao tocar em capas e botões. Só Android (iPhone não permite), nunca na TV, nunca em cima do vídeo.
// Usa o mesmo botão "Sons e vibração" de Acessibilidade (cec-sons).
export function VibracaoToque() {
  useEffect(() => {
    try {
      if (typeof navigator.vibrate !== 'function') return;
      if (document.documentElement.hasAttribute('data-tv')) return;
      if (window.matchMedia('(hover: hover)').matches) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    } catch { return; }
    let ultimo = 0;
    const aoToque = (e: PointerEvent) => {
      try {
        if (localStorage.getItem('cec-sons') === '0') return;
        const alvo = e.target as HTMLElement | null;
        if (!alvo?.closest) return;
        if (alvo.closest('video, .video-js, [aria-modal="true"]')) return;
        if (!alvo.closest('.focusable, a[href], button')) return;
        const agora = performance.now();
        if (agora - ultimo < 120) return;
        ultimo = agora;
        navigator.vibrate(8);
      } catch { /* sem vibração */ }
    };
    document.addEventListener('pointerdown', aoToque, { passive: true });
    return () => document.removeEventListener('pointerdown', aoToque);
  }, []);
  return null;
}
