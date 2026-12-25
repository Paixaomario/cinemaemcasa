'use client';

import { useEffect } from 'react';

// Página de um filme/série: o foco (controle remoto da TV ou teclado) já nasce no botão "Assistir",
// então basta apertar OK/Enter. Não rola a tela e não mexe em nada se o usuário já focou outra coisa.
export function FocarAssistir() {
  useEffect(() => {
    const t = setTimeout(() => {
      const ativo = document.activeElement as HTMLElement | null;
      // Se o usuário já focou algo no conteúdo da página, não atrapalha.
      if (ativo && ativo !== document.body && ativo.closest('main')) return;
      document.querySelector<HTMLElement>('main a[href*="/assistir"]')?.focus({ preventScroll: true });
    }, 250);
    return () => clearTimeout(t);
  }, []);
  return null;
}
