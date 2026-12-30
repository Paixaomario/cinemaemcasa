'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { entrarTelaCheia } from '@/lib/telaCheia';

// Link para a página do player que, no mesmo toque, já entra em tela
// cheia/paisagem — o filme começa direto, sem apertar play de novo.
//
// Com `cinema`, o próprio botão Assistir faz a "abertura de cinema" (antes era um 2º botão "Sessão cinema"):
// a tela escurece com a contagem regressiva 3-2-1 e o filme abre em tela cheia (toque para cancelar). Não vale na TV, para quem
// pediu menos animação no aparelho, nem se a pessoa desligou em Ajustes (cec-cinema = '0').
export function LinkAssistir({
  href,
  className,
  children,
  cinema = false,
  ...resto
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
  cinema?: boolean;
} & Record<string, unknown>) {
  const router = useRouter();
  // abertura de cinema: contagem regressiva 3-2-1 (como era o botão "Sessão cinema"); n === null = parada
  const [n, setN] = useState<number | null>(null);

  useEffect(() => {
    if (n === null) return;
    if (n === 0) { router.push(href); return; }
    const t = setTimeout(() => setN(n - 1), 900);
    return () => clearTimeout(t);
  }, [n, href, router]);

  const aoClicar = (e: React.MouseEvent<HTMLAnchorElement>) => {
    let efeito = false;
    try {
      efeito =
        cinema &&
        !document.documentElement.hasAttribute('data-tv') &&
        localStorage.getItem('cec-cinema') !== '0' &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
        e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
    } catch { /* sem efeito */ }
    entrarTelaCheia();
    if (efeito) {
      e.preventDefault();
      setN(3);
    }
  };

  return (
    <>
      <Link href={href} prefetch={false} className={className} onClick={aoClicar} {...resto}>
        {children}
      </Link>
      {n !== null && n > 0 && typeof document !== 'undefined' && createPortal(
        <div role="status" aria-label={`Abrindo o filme em ${n}`} className="fixed inset-0 z-[9999] bg-black flex flex-col items-center justify-center overflow-hidden" onClick={() => setN(null)}>
          {/* vinheta de sala de cinema: luz do projetor no centro, bordas escuras */}
          <div aria-hidden="true" className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, rgba(232,201,122,.13) 0%, rgba(29,78,122,.10) 32%, rgba(0,0,0,0) 62%), radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(0,0,0,.85) 100%)' }} />
          <p className="absolute top-[7vh] text-[0.75rem] md:text-[0.9rem] tracking-[0.5em] text-[#E8C97A]/80 font-semibold">CINEMA EM CASA</p>
          {/* "régua" de contagem de filme antigo: anel fino e cruz atrás do número */}
          <div className="relative flex items-center justify-center w-[min(62vw,22rem)] aspect-square">
            <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full text-[#E8C97A]/55" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="0.6">
              <circle cx="100" cy="100" r="94" /><circle cx="100" cy="100" r="82" strokeOpacity=".5" />
              <line x1="0" y1="100" x2="200" y2="100" /><line x1="100" y1="0" x2="100" y2="200" />
            </svg>
            <p key={n} className="relative font-heading font-extrabold text-[9rem] md:text-[11rem] leading-none text-[#E8C97A] animate-pulse">{n}</p>
          </div>
          <span className="block h-px w-40 mt-3 bg-gradient-to-r from-transparent via-[#E8C97A] to-transparent" aria-hidden="true" />
          <p className="mt-4 text-[0.75rem] tracking-[0.35em] text-[#E8C97A]/90 font-semibold">SESSÃO CINEMA</p>
          <p className="text-white/50 mt-6 text-sm">Toque para cancelar</p>
        </div>,
        document.body
      )}
    </>
  );
}
