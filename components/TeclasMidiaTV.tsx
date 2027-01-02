'use client';

import { useEffect } from 'react';

// Teclas dedicadas de mídia do controle da TV (Play/Pause/Stop/Avançar/Voltar
// rápido) — existem em parte dos controles LG além das setas. O player
// (components/Player.tsx) já trata Espaço/setas/F/M pelo teclado; aqui só
// traduzimos essas teclas físicas para as mesmas ações no elemento <video>
// em tela, sem mexer no player (mesma técnica já usada em ReceptorControle).
const CODIGO_PARA_ACAO: Record<number, 'playpause' | 'play' | 'pause' | 'stop' | 'mais10' | 'menos10'> = {
  179: 'playpause', // MediaPlayPause
  415: 'play', // MediaPlay
  19: 'pause', // MediaPause
  413: 'stop', // MediaStop
  417: 'mais10', // MediaFastForward
  412: 'menos10' // MediaRewind
};

export function TeclasMidiaTV() {
  useEffect(() => {
    if (!document.documentElement.hasAttribute('data-tv')) return;
    const aoTeclar = (e: KeyboardEvent) => {
      const acao = CODIGO_PARA_ACAO[e.keyCode];
      if (!acao) return;
      const v = document.querySelector('video') as HTMLVideoElement | null;
      if (!v) return;
      e.preventDefault();
      if (acao === 'playpause') { if (v.paused) v.play().catch(() => {}); else v.pause(); }
      else if (acao === 'play') v.play().catch(() => {});
      else if (acao === 'pause') v.pause();
      else if (acao === 'stop') { v.pause(); v.currentTime = 0; }
      else if (acao === 'mais10') v.currentTime = Math.min(v.duration || Infinity, v.currentTime + 10);
      else if (acao === 'menos10') v.currentTime = Math.max(0, v.currentTime - 10);
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, []);
  return null;
}
