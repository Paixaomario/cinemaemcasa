'use client';

import { useEffect } from 'react';

// Página de um filme/série: o foco (controle remoto da TV ou teclado) SEMPRE nasce no botão "Assistir".
// Antes tentava uma única vez aos 250 ms e falhava quando a página chegava mais devagar (ou outro código
// tomava o foco). Agora insiste até ~8 s: acha o botão (inclusive se aparecer depois), foca, e re-foca se
// algo roubar o foco para o nada (body). Para assim que a pessoa interagir de propósito (tecla/toque/mouse
// em outro lugar), para nunca atrapalhar. Não rola a tela.
export function FocarAssistir() {
  useEffect(() => {
    let parar = false;
    let interagiu = false;
    const alvo = () => document.querySelector<HTMLElement>('main a[href*="/assistir"]');
    const tentar = () => {
      if (parar || interagiu) return;
      const el = alvo();
      if (!el || document.activeElement === el) return;
      const ativo = document.activeElement as HTMLElement | null;
      // só não rouba o foco se a pessoa já escolheu outro botão da própria página
      if (ativo && ativo !== document.body && ativo.closest('main') && ativo.tagName !== 'BODY') return;
      el.focus({ preventScroll: true });
    };
    // Qualquer tecla de navegação já é intenção: a primeira seta/tab depois do foco inicial não deve ser "roubada".
    const marcar = (e: Event) => {
      const alvoEvt = e.target as HTMLElement | null;
      if (alvoEvt && alvoEvt.closest?.('main a[href*="/assistir"]') && e.type !== 'pointerdown') return;
      interagiu = true;
    };
    window.addEventListener('pointerdown', marcar, true);
    window.addEventListener('wheel', marcar, { capture: true, passive: true });
    const inicio = Date.now();
    tentar();
    const t = window.setInterval(() => {
      tentar();
      if (Date.now() - inicio > 8000) window.clearInterval(t);
    }, 150);
    const fim = window.setTimeout(() => { parar = true; }, 8500);
    // teclas: depois do foco inicial feito, qualquer tecla passa a ser da pessoa
    const aoTecla = () => { if (alvo() && document.activeElement === alvo()) interagiu = true; };
    window.addEventListener('keydown', aoTecla, true);
    return () => {
      parar = true;
      window.clearInterval(t);
      window.clearTimeout(fim);
      window.removeEventListener('pointerdown', marcar, true);
      window.removeEventListener('wheel', marcar, true);
      window.removeEventListener('keydown', aoTecla, true);
    };
  }, []);
  return null;
}
