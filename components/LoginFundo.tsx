'use client';

import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

// Mosaico de capas aleatórias ao fundo da tela de login (estilo Netflix).
// Uma única consulta leve; sem capas, fica só o fundo preto.
export function LoginFundo() {
  const [capas, setCapas] = useState<string[]>([]);

  useEffect(() => {
    let ativo = true;
    (async () => {
      const inicio = Math.floor(Math.random() * 200);
      const { data } = await supabaseBrowser
        .from('cinema')
        .select('poster')
        .not('poster', 'is', null)
        .order('rating', { ascending: false })
        .range(inicio, inicio + 69);
      if (!ativo || !data) return;
      const urls = data.map((d: any) => String(d.poster)).filter((u) => u.startsWith('http'));
      for (let i = urls.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [urls[i], urls[j]] = [urls[j], urls[i]];
      }
      setCapas(urls.slice(0, 56));
    })();
    return () => {
      ativo = false;
    };
  }, []);

  return (
    <div className="fixed inset-0 -z-0 overflow-hidden bg-black" aria-hidden="true">
      <div className="absolute -inset-[20%] -rotate-6 grid grid-cols-4 sm:grid-cols-5 md:grid-cols-7 xl:grid-cols-9 gap-2 md:gap-3 opacity-70">
        {capas.map((u, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={u + i}
            src={u}
            alt=""
            loading="lazy"
            onError={(e) => ((e.currentTarget as HTMLImageElement).style.visibility = 'hidden')}
            className="w-full aspect-[2/3] object-cover rounded"
          />
        ))}
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/25 to-black/85" />
    </div>
  );
}
