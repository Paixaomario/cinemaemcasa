'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';

// Tecla "Voltar" do controle remoto da LG (webOS = código 461) e de outras TVs
// (Tizen 10009). Fora da Home volta uma tela; na Home deixa o sistema fechar o app.
// O player trata a própria tecla (vai para a página do título).
export function TeclaVoltar() {
  const pathname = usePathname() || '';
  const router = useRouter();
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      const ehVoltar = e.keyCode === 461 || e.keyCode === 10009 || e.key === 'GoBack' || e.key === 'BrowserBack';
      if (!ehVoltar) return;
      if (pathname === '/' || pathname.startsWith('/login') || pathname.includes('/assistir')) return;
      e.preventDefault();
      router.back();
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [pathname, router]);
  return null;
}
