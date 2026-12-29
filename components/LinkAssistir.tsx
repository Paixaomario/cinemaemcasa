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
// a tela escurece suavemente por menos de 1 segundo e o filme abre em tela cheia. Não vale na TV, para quem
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
  const [abrindo, setAbrindo] = useState(false);

  useEffect(() => {
    if (!abrindo) return;
    const t = setTimeout(() => router.push(href), 850);
    return () => clearTimeout(t);
  }, [abrindo, href, router]);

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
      setAbrindo(true);
    }
  };

  return (
    <>
      <Link href={href} prefetch={false} className={className} onClick={aoClicar} {...resto}>
        {children}
      </Link>
      {abrindo && typeof document !== 'undefined' && createPortal(
        <div role="status" aria-label="Abrindo o filme" className="fixed inset-0 z-[9999] bg-black flex flex-col items-center justify-center" style={{ animation: 'cecCinemaEntra .5s ease both' }}>
          <span className="block h-px w-40 bg-gradient-to-r from-transparent via-[#E8C97A] to-transparent" style={{ animation: 'cecCinemaLinha .85s ease both' }} />
          <p className="mt-4 text-[0.75rem] tracking-[0.35em] text-[#E8C97A]/90 font-semibold">SESSÃO CINEMA</p>
          <style>{'@keyframes cecCinemaEntra{from{opacity:0}to{opacity:1}}@keyframes cecCinemaLinha{from{transform:scaleX(.1);opacity:0}to{transform:scaleX(1);opacity:1}}'}</style>
        </div>,
        document.body
      )}
    </>
  );
}
