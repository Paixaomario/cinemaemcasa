'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Setas douradas nas bordas das fileiras (PC com mouse). Uma única instância para o site todo: acha a fileira sob o mouse
// (uma lista que rola de lado, com 3+ capas) e mostra as setas nas pontas dela. Não aparece na TV nem no celular.
export function SetasFileira() {
  const [pos, setPos] = useState<{ esq: number; dir: number; y: number; podeEsq: boolean; podeDir: boolean } | null>(null);
  const alvo = useRef<HTMLElement | null>(null);
  const sumir = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (document.documentElement.hasAttribute('data-tv')) return;
    if (!window.matchMedia('(hover: hover) and (min-width: 768px)').matches) return;

    const achar = (el: Element | null): HTMLElement | null => {
      for (let n = el as HTMLElement | null, i = 0; n && n !== document.body && i < 12; n = n.parentElement, i++) {
        const o = getComputedStyle(n).overflowX;
        if ((o === 'auto' || o === 'scroll') && n.scrollWidth > n.clientWidth + 40 && n.querySelectorAll('a[href]').length >= 3) return n;
      }
      return null;
    };
    const medir = (n: HTMLElement) => {
      const r = n.getBoundingClientRect();
      setPos({ esq: r.left, dir: r.right, y: r.top + r.height / 2, podeEsq: n.scrollLeft > 8, podeDir: n.scrollLeft < n.scrollWidth - n.clientWidth - 8 });
    };
    const aoMover = (e: MouseEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.('[data-setas-fileira], [aria-modal="true"], video')) return;
      const n = achar(e.target as Element);
      if (sumir.current) clearTimeout(sumir.current);
      if (n) { alvo.current = n; medir(n); }
      else sumir.current = setTimeout(() => { alvo.current = null; setPos(null); }, 350);
    };
    const aoRolar = () => { if (alvo.current) medir(alvo.current); };
    document.addEventListener('mousemove', aoMover, { passive: true });
    document.addEventListener('scroll', aoRolar, { passive: true, capture: true });
    return () => { document.removeEventListener('mousemove', aoMover); document.removeEventListener('scroll', aoRolar, true); };
  }, []);

  if (!pos) return null;
  const ir = (d: 1 | -1) => alvo.current?.scrollBy({ left: d * alvo.current.clientWidth * 0.8, behavior: 'smooth' });
  const base = 'fixed z-[120] -translate-y-1/2 grid place-items-center w-11 h-14 rounded-md bg-black/70 border border-[#E8C97A]/60 text-[#E8C97A] hover:bg-[#E8C97A] hover:text-black transition';
  return createPortal(
    <div data-setas-fileira>
      {pos.podeEsq && <button type="button" aria-label="Voltar fileira" onClick={() => ir(-1)} className={base} style={{ left: pos.esq + 6, top: pos.y }}><i className="ti ti-chevron-left text-2xl" aria-hidden="true" /></button>}
      {pos.podeDir && <button type="button" aria-label="Avançar fileira" onClick={() => ir(1)} className={base} style={{ left: pos.dir - 50, top: pos.y }}><i className="ti ti-chevron-right text-2xl" aria-hidden="true" /></button>}
    </div>,
    document.body
  );
}
