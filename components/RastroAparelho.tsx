'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';
import { perfilIdAtual } from '@/lib/perfilAtivo';

export function idDoAparelho(): string {
  try {
    let v = localStorage.getItem('cec-aparelho');
    if (!v) { v = Math.random().toString(36).slice(2, 12); localStorage.setItem('cec-aparelho', v); }
    return v;
  } catch { return 'sem-id'; }
}
export function rotuloDoAparelho(): string {
  const ua = navigator.userAgent;
  if (document.documentElement.hasAttribute('data-tv') || /web0s|webos|smart-?tv|tizen|aft[a-z]|bravia/i.test(ua)) return 'TV';
  if (/ipad|tablet/i.test(ua)) return 'tablet';
  if (/mobi|android|iphone/i.test(ua)) return 'celular';
  return 'computador';
}

// Só ANOTA (a cada 30 s e ao sair) em qual aparelho e em que ponto o perfil está assistindo. Apenas lê o tempo do vídeo; não mexe no player.
export function RastroAparelho() {
  const pathname = usePathname() || '';
  useEffect(() => {
    if (!/^\/(filmes\/\d+|series\/\d+)\/assistir/.test(pathname)) return;
    let parar = false;
    const anotar = async () => {
      try {
        const v = document.querySelector('video');
        const seg = Math.floor(v?.currentTime || 0);
        if (parar || seg < 30) return;
        const { data: u } = await supabaseBrowser.auth.getUser();
        if (!u.user) return;
        await supabaseBrowser.from('progresso_aparelho').upsert({
          user_id: u.user.id, perfil_id: perfilIdAtual(), aparelho: idDoAparelho(), rotulo: rotuloDoAparelho(),
          href: pathname, titulo: document.title.replace(/\s*[·|–-]\s*Cinema em Casa.*$/i, '').slice(0, 120), segundos: seg, atualizado_em: new Date().toISOString()
        });
      } catch { /* nunca atrapalha */ }
    };
    const t = setInterval(anotar, 30_000);
    const sair = () => { void anotar(); };
    window.addEventListener('pagehide', sair);
    return () => { parar = false; clearInterval(t); window.removeEventListener('pagehide', sair); void anotar(); };
  }, [pathname]);
  return null;
}
