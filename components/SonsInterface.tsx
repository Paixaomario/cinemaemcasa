'use client';

import { useEffect } from 'react';

// Clique suave ao navegar (foco em botões e capas). Só no PC, nunca na TV, nunca durante vídeo tocando. Desligável em Configurações.
export function SonsInterface() {
  useEffect(() => {
    try {
      if (document.documentElement.hasAttribute('data-tv')) return;
      if (!window.matchMedia('(hover: hover)').matches) return;
      if (localStorage.getItem('cec-sons') === '0') return;
    } catch { return; }
    let ctx: AudioContext | null = null;
    let ultimo = 0;
    const iniciar = () => {
      if (ctx) return;
      try { const C = window.AudioContext || (window as any).webkitAudioContext; if (C) ctx = new C(); } catch { ctx = null; }
    };
    const tocar = () => {
      if (!ctx || ctx.state !== 'running') return;
      const v = document.querySelector('video');
      if (v && !v.paused) return;
      const agora = performance.now();
      if (agora - ultimo < 70) return;
      ultimo = agora;
      try {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(1500, ctx.currentTime); o.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.04);
        g.gain.setValueAtTime(0.018, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.05);
        o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.06);
      } catch { /* sem som */ }
    };
    const aoFocar = (e: FocusEvent) => { if ((e.target as HTMLElement | null)?.classList?.contains('focusable')) tocar(); };
    const aoGesto = () => { iniciar(); ctx?.resume?.().catch(() => undefined); };
    window.addEventListener('pointerdown', aoGesto, { passive: true });
    window.addEventListener('keydown', aoGesto, { passive: true });
    document.addEventListener('focusin', aoFocar);
    return () => { window.removeEventListener('pointerdown', aoGesto); window.removeEventListener('keydown', aoGesto); document.removeEventListener('focusin', aoFocar); try { ctx?.close(); } catch { /* ok */ } };
  }, []);
  return null;
}
