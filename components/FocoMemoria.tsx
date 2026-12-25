'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

// Controle remoto: ao VOLTAR de um título para a lista, o foco volta na mesma capa (e não ao início da tela).
// Só guarda o último link clicado de cada página; só age quando a navegação foi um "voltar".
export function FocoMemoria() {
  const pathname = usePathname();

  useEffect(() => {
    const guardar = (e: Event) => {
      const a = (e.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a) return;
      try { sessionStorage.setItem('cec-foco', JSON.stringify({ path: location.pathname, href: a.getAttribute('href') })); } catch { /* ok */ }
    };
    const voltou = () => { try { sessionStorage.setItem('cec-voltou', String(Date.now())); } catch { /* ok */ } };
    document.addEventListener('click', guardar, true);
    window.addEventListener('popstate', voltou);
    return () => { document.removeEventListener('click', guardar, true); window.removeEventListener('popstate', voltou); };
  }, []);

  useEffect(() => {
    let salvo: { path: string; href: string } | null = null;
    let quando = 0;
    try {
      salvo = JSON.parse(sessionStorage.getItem('cec-foco') || 'null');
      quando = Number(sessionStorage.getItem('cec-voltou') || 0);
      sessionStorage.removeItem('cec-voltou');
    } catch { /* ok */ }
    if (!salvo || salvo.path !== pathname || Date.now() - quando > 4000) return;
    let tentativas = 0;
    const procurar = () => {
      const el = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href]')).find((a) => a.getAttribute('href') === salvo!.href);
      if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center', inline: 'center' }); return; }
      if (++tentativas < 8) setTimeout(procurar, 250);
    };
    setTimeout(procurar, 200);
  }, [pathname]);

  return null;
}
