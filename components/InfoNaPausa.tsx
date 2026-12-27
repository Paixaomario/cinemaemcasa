'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

// Ao pausar o vídeo por alguns segundos, mostra título, sinopse e elenco (como na HBO Max). Só OBSERVA o <video> da página:
// não altera o player. Some sozinho ao dar play e nunca captura toques (pointer-events: none).
export function InfoNaPausa({ titulo, subtitulo, sinopse, elenco }: { titulo: string; subtitulo?: string; sinopse?: string; elenco?: string[] }) {
  const [visivel, setVisivel] = useState(false);
  const [alvo, setAlvo] = useState<Element | null>(null);

  useEffect(() => {
    let video: HTMLVideoElement | null = null;
    let espera: ReturnType<typeof setTimeout> | null = null;
    const esconder = () => { if (espera) clearTimeout(espera); espera = null; setVisivel(false); };
    const aoPausar = () => {
      if (!video || video.ended || video.seeking) return;
      if (espera) clearTimeout(espera);
      espera = setTimeout(() => {
        if (video && video.paused && !video.ended) { setAlvo(document.fullscreenElement || document.body); setVisivel(true); }
      }, 2500);
    };
    const ligar = (v: HTMLVideoElement) => {
      video = v;
      v.addEventListener('pause', aoPausar);
      v.addEventListener('play', esconder);
      v.addEventListener('playing', esconder);
      v.addEventListener('seeking', esconder);
      v.addEventListener('ended', esconder);
    };
    // o <video> é criado pelo player: procura por até 15 s
    let tentativas = 0;
    const busca = setInterval(() => {
      const v = document.querySelector('video');
      if (v) { clearInterval(busca); ligar(v); } else if (++tentativas > 30) clearInterval(busca);
    }, 500);
    const aoTrocarTela = () => { if (visivel) setAlvo(document.fullscreenElement || document.body); };
    document.addEventListener('fullscreenchange', aoTrocarTela);
    return () => {
      clearInterval(busca); if (espera) clearTimeout(espera);
      document.removeEventListener('fullscreenchange', aoTrocarTela);
      if (video) { video.removeEventListener('pause', aoPausar); video.removeEventListener('play', esconder); video.removeEventListener('playing', esconder); video.removeEventListener('seeking', esconder); video.removeEventListener('ended', esconder); }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!visivel || !alvo) return null;
  return createPortal(
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[2147483000] bg-gradient-to-r from-black/85 via-black/45 to-transparent [animation:cecPausa_0.5s_ease-out_both]">
      <div className="absolute left-[5vw] top-1/2 -translate-y-1/2 max-w-[min(36rem,80vw)]">
        <p className="text-[0.75rem] tracking-[0.14em] text-[#E8C97A] font-semibold mb-1">PAUSADO</p>
        <p className="font-titulo font-bold text-[clamp(1.6rem,3.6vw,3.2rem)] leading-tight text-white drop-shadow-lg">{titulo}</p>
        {subtitulo && <p className="text-[clamp(0.95rem,1.3vw,1.4rem)] text-white/80 mt-1">{subtitulo}</p>}
        {sinopse && <p className="text-[clamp(0.85rem,1.1vw,1.2rem)] text-white/80 mt-3 line-clamp-4">{sinopse}</p>}
        {elenco && elenco.length > 0 && <p className="text-[clamp(0.8rem,1vw,1.1rem)] text-white/60 mt-3">Elenco: {elenco.slice(0, 5).join(', ')}</p>}
      </div>
    </div>,
    alvo
  );
}
