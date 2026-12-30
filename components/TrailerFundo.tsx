'use client';

import { useEffect, useState } from 'react';

// Trailer MUDO ao fundo da página do título (só computador): depois de ~2,5 s parado na página, o trailer do YouTube entra
// suavemente atrás das informações. Não roda na TV, no celular, com "economia de dados" ligada, com redução de movimento
// ou em conexão lenta. Um botão discreto permite parar. A chave vem de /api/trailer (cache de 1 dia).
export function TrailerFundo({ tmdbId, tipo }: { tmdbId: number | null | undefined; tipo: 'movie' | 'series' }) {
  const [chave, setChave] = useState<string | null>(null);
  const [visivel, setVisivel] = useState(false);
  const [parado, setParado] = useState(false);

  useEffect(() => {
    if (!tmdbId) return;
    try {
      const nav = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
      if (
        document.documentElement.hasAttribute('data-tv') ||
        !window.matchMedia('(min-width: 1024px) and (hover: hover)').matches ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        localStorage.getItem('cec-economia') === '1' ||
        nav.connection?.saveData ||
        (nav.connection?.effectiveType && nav.connection.effectiveType !== '4g')
      ) return;
    } catch { /* segue */ }
    let vivo = true;
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/trailer?tmdbId=${tmdbId}&tipo=${tipo}`);
        const d = await r.json();
        if (vivo && d?.key) { setChave(String(d.key)); setTimeout(() => vivo && setVisivel(true), 600); }
      } catch { /* sem trailer */ }
    }, 2500);
    return () => { vivo = false; clearTimeout(t); };
  }, [tmdbId, tipo]);

  if (!chave || parado) return null;
  return (
    <>
      <div aria-hidden="true" className={`absolute inset-0 overflow-hidden transition-opacity duration-1000 ${visivel ? 'opacity-45' : 'opacity-0'}`}>
        <iframe
          title="Trailer"
          tabIndex={-1}
          allow="autoplay; encrypted-media"
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 border-0 pointer-events-none"
          style={{ width: 'max(100%, 177.78vh)', height: 'max(100%, 56.25vw)' }}
          src={`https://www.youtube-nocookie.com/embed/${chave}?autoplay=1&mute=1&controls=0&loop=1&playlist=${chave}&modestbranding=1&rel=0&playsinline=1&disablekb=1`}
        />
      </div>
      <button
        type="button"
        onClick={() => setParado(true)}
        className="pointer-events-auto absolute bottom-6 right-6 z-20 rounded-full border border-white/30 bg-black/50 px-3 py-1.5 text-[0.75rem] text-white/80 hover:text-white"
      >
        Parar trailer
      </button>
    </>
  );
}
