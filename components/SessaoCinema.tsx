'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';

// "Sessão cinema": escurece tudo, faz contagem regressiva 3-2-1 e abre o filme em tela cheia. Só leva ao link de assistir (o player não é alterado).
export function SessaoCinema({ href }: { href: string }) {
  const router = useRouter();
  const [n, setN] = useState<number | null>(null);
  const [tv, setTv] = useState(true);
  useEffect(() => { setTv(document.documentElement.hasAttribute('data-tv')); }, []);
  useEffect(() => {
    if (n === null) return;
    if (n === 0) { router.push(href); return; }
    const t = setTimeout(() => setN(n - 1), 900);
    return () => clearTimeout(t);
  }, [n, href, router]);
  if (tv) return null;
  const iniciar = () => {
    try { document.documentElement.requestFullscreen?.().catch(() => undefined); } catch { /* ok */ }
    setN(3);
  };
  return (
    <>
      <button type="button" onClick={iniciar} className="focusable rounded-card border border-white/30 bg-white/5 text-white/90 hover:border-gold hover:text-gold transition text-[clamp(0.95rem,1.2vw,1.5rem)] px-[clamp(1rem,1.6vw,2.2rem)] py-[clamp(0.7rem,1vw,1.3rem)]">
        <i className="ti ti-movie mr-2" aria-hidden="true" />Sessão cinema
      </button>
      {n !== null && n > 0 && typeof document !== 'undefined' && createPortal(
        <div role="status" className="fixed inset-0 z-[9999] bg-black flex flex-col items-center justify-center" onClick={() => setN(null)}>
          <p key={n} className="font-heading font-extrabold text-[9rem] leading-none text-gold animate-pulse">{n}</p>
          <p className="text-white/50 mt-4 text-sm">Toque para cancelar</p>
        </div>,
        document.body
      )}
    </>
  );
}
