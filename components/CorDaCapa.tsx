'use client';

import { useEffect, useState } from 'react';
import { tamanhoTMDB } from '@/lib/exibicao';

// Cor dominante da capa: tinge o fundo da página do título (efeito "cada filme com sua identidade").
// Lê uma versão minúscula da capa no navegador; se o servidor da imagem não permitir, simplesmente não tinge.
export function CorDaCapa({ capa }: { capa: string | null | undefined }) {
  const [cor, setCor] = useState('');
  useEffect(() => {
    if (!capa || document.documentElement.hasAttribute('data-tv')) return;
    let vivo = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 12;
        const x = c.getContext('2d');
        if (!x) return;
        x.drawImage(img, 0, 0, 12, 12);
        const d = x.getImageData(0, 0, 12, 12).data;
        let r = 0, g = 0, b = 0, peso = 0;
        for (let i = 0; i < d.length; i += 4) {
          const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
          const w = 0.15 + (mx - mn) / 255; // dá mais peso às cores vivas
          if (mx < 25) continue; // ignora o preto
          r += d[i] * w; g += d[i + 1] * w; b += d[i + 2] * w; peso += w;
        }
        if (peso > 0 && vivo) setCor(`${Math.round(r / peso)}, ${Math.round(g / peso)}, ${Math.round(b / peso)}`);
      } catch { /* sem tinta */ }
    };
    img.src = tamanhoTMDB(capa, 'w92') || capa;
    return () => { vivo = false; };
  }, [capa]);
  if (!cor) return null;
  return (
    <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[100vh] pointer-events-none transition-opacity duration-700"
      style={{ background: `radial-gradient(ellipse at 12% 0%, rgba(${cor}, .55) 0%, rgba(${cor}, 0) 62%), radial-gradient(ellipse at 100% 100%, rgba(${cor}, .22) 0%, rgba(${cor}, 0) 55%)`, mixBlendMode: 'screen' }} />
  );
}
