'use client';

import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { tamanhoTMDB } from '@/lib/exibicao';

// Fundo da tela de login: "parede de cinema" — colunas de capas que sobem e descem devagar (só transform,
// leve), com brilhos azul/dourado e vinheta para o cartão de login saltar aos olhos. Sem capas = fundo preto elegante.
const COLUNAS = 6;
const POR_COLUNA = 7;

export function LoginFundo() {
  const [capas, setCapas] = useState<string[]>([]);

  useEffect(() => {
    let ativo = true;
    (async () => {
      try {
        const inicio = Math.floor(Math.random() * 120);
        const { data } = await supabaseBrowser
          .from('cinema')
          .select('poster')
          .not('poster', 'is', null)
          .order('rating', { ascending: false })
          .range(inicio, inicio + 79);
        if (!ativo || !data) return;
        const urls = data.map((d: any) => tamanhoTMDB(String(d.poster), 'w342') || '').filter((u) => u.startsWith('http'));
        for (let i = urls.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [urls[i], urls[j]] = [urls[j], urls[i]];
        }
        setCapas(urls.slice(0, COLUNAS * POR_COLUNA));
      } catch { /* fica o fundo preto */ }
    })();
    return () => { ativo = false; };
  }, []);

  const colunas = Array.from({ length: COLUNAS }, (_, c) => capas.slice(c * POR_COLUNA, (c + 1) * POR_COLUNA));

  return (
    <div className="fixed inset-0 overflow-hidden bg-black" aria-hidden="true">
      <div className="absolute inset-0 flex justify-center gap-3 md:gap-4 px-3 -rotate-[8deg] scale-[1.25] opacity-[.55]">
        {colunas.map((col, c) => (
          <div key={c} className={`${c > 2 ? 'hidden md:flex' : 'flex'} ${c > 3 ? 'hidden lg:flex' : ''} w-[34vw] md:w-[16vw] lg:w-[13vw] shrink-0 overflow-hidden`} style={{ marginTop: c % 2 ? '-12vh' : '-2vh' }}>
            <div className={`login-coluna ${c % 2 ? 'desce' : ''} ${c % 3 === 2 ? 'lenta' : ''} flex flex-col gap-3 md:gap-4 w-full`}>
              {[...col, ...col].map((u, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={u} alt="" loading="lazy" decoding="async" onError={(e) => ((e.currentTarget as HTMLImageElement).style.visibility = 'hidden')} className="w-full aspect-[2/3] object-cover rounded-lg shadow-[0_8px_30px_rgba(0,0,0,.6)]" />
              ))}
            </div>
          </div>
        ))}
      </div>
      {/* brilhos de marca */}
      <div className="login-brilho absolute -top-[20%] -left-[10%] w-[60vw] h-[60vw] rounded-full bg-[#1D4E7A] blur-[120px] opacity-60" />
      <div className="login-brilho absolute -bottom-[25%] -right-[10%] w-[50vw] h-[50vw] rounded-full bg-[#E8C97A] blur-[140px] opacity-25" style={{ animationDelay: '3s' }} />
      {/* vinheta + escurecimento para dar leitura ao cartão */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,.35)_0%,rgba(0,0,0,.85)_75%,#000_100%)]" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-transparent to-black/80" />
    </div>
  );
}
