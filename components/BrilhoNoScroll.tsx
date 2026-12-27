'use client';

import { useEffect } from 'react';

// Celular/tablet (sem mouse): o reflexo de luz passa uma única vez quando a capa aparece na tela ao rolar.
export function BrilhoNoScroll() {
  useEffect(() => {
    try {
      if (document.documentElement.hasAttribute('data-tv')) return;
      if (window.matchMedia('(hover: hover)').matches) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (localStorage.getItem('cec-economia') === '1') return;
    } catch { return; }
    if (typeof IntersectionObserver === 'undefined') return;
    const visto = new WeakSet<Element>();
    const io = new IntersectionObserver((entradas) => {
      for (const e of entradas) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        const el = e.target as HTMLElement;
        window.setTimeout(() => { el.classList.add('brilhou'); window.setTimeout(() => el.classList.remove('brilhou'), 1200); }, Math.random() * 350);
      }
    }, { threshold: 0.6 });
    const varrer = () => {
      document.querySelectorAll('.capa-viva').forEach((el) => { if (!visto.has(el)) { visto.add(el); io.observe(el); } });
    };
    varrer();
    let agendado = 0;
    const mo = new MutationObserver(() => { if (agendado) return; agendado = window.setTimeout(() => { agendado = 0; varrer(); }, 400); });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); if (agendado) clearTimeout(agendado); };
  }, []);
  return null;
}
