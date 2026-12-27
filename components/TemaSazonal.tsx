'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

type Tema = { simbolo: string; qtd: number; cor?: string };

function temaDoDia(d = new Date()): Tema | null {
  const m = d.getMonth() + 1, dia = d.getDate();
  if (m === 12 || (m === 1 && dia <= 6)) return { simbolo: '❄', qtd: 22, cor: '#cfe8ff' };      // Natal / Ano Novo: neve
  if (m === 10 && dia >= 24 || m === 11 && dia <= 2) return { simbolo: '🎃', qtd: 10 };          // Halloween
  if (m === 2 && dia >= 20 || m === 3 && dia <= 10) return { simbolo: '★', qtd: 14, cor: '#E8C97A' }; // temporada de prêmios
  return null;
}

// Detalhes sazonais bem leves, só na tela (não captura toques). Desligados na TV, no player, com "economia de dados" ou "reduzir movimento".
export function TemaSazonal() {
  const pathname = usePathname() || '';
  const [tema, setTema] = useState<Tema | null>(null);
  useEffect(() => {
    try {
      if (document.documentElement.hasAttribute('data-tv')) return;
      if (localStorage.getItem('cec-economia') === '1' || localStorage.getItem('cec-sem-tema') === '1') return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      setTema(temaDoDia());
    } catch { /* sem tema */ }
  }, []);
  if (!tema || /\/assistir/.test(pathname) || pathname.startsWith('/login')) return null;
  return (
    <div aria-hidden="true" className="fixed inset-0 z-[5] overflow-hidden pointer-events-none">
      {Array.from({ length: tema.qtd }).map((_, i) => (
        <span key={i} className="absolute -top-8 select-none"
          style={{ left: `${(i * 97) % 100}%`, fontSize: `${10 + ((i * 7) % 14)}px`, color: tema.cor, opacity: 0.55, animation: `cecQueda ${12 + ((i * 5) % 14)}s linear ${-((i * 3) % 18)}s infinite` }}>
          {tema.simbolo}
        </span>
      ))}
    </div>
  );
}
