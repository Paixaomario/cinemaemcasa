'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { tamanhoTMDB } from '@/lib/exibicao';
import { supabaseBrowser } from '@/lib/supabase/client';
import { perfilIdAtual } from '@/lib/perfilAtivo';

interface Item {
  id: string | number;
  href: string;
  poster: string | null;
  fundo?: string | null;
  titulo: string;
  progresso?: number | null;
  restanteMin?: number | null;
  totalMin?: number | null;
  rotulo?: string | null;
  chaves?: string[];
}

function fmt(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

// "Continuar assistindo" no padrão Netflix: miniatura 16:9 do MESMO tamanho das demais linhas,
// barra de progresso fina na base, ícone de play e, embaixo, título + "faltam X min · de Y".
function Cartao({ item }: { item: Item }) {
  const [quebrada, setQuebrada] = useState(false);
  const img = (!quebrada && (item.fundo || item.poster)) || item.poster;
  const pct = Math.min(100, Math.max(0, Math.round(item.progresso ?? 0)));
  return (
    <Link href={item.href} prefetch={false} className="focusable block rounded-[4px] outline-none group">
      <div className="relative aspect-video overflow-hidden rounded-[4px] bg-card ring-1 ring-white/10">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={tamanhoTMDB(img, 'w500') ?? undefined} alt={item.titulo} loading="lazy" decoding="async" className="w-full h-full object-cover" onError={() => setQuebrada(true)} />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-accent to-card flex items-center justify-center p-2 text-center text-[0.875rem] font-bold text-white/90">{item.titulo}</div>
        )}
        <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/35 group-focus:bg-black/35">
          <span className="flex items-center justify-center w-[2.75rem] h-[2.75rem] rounded-full border-2 border-white/90 bg-black/50">
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-[1.25rem] h-[1.25rem] text-white ml-0.5" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-[4px] bg-white/30" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-gold" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <div className="pt-1.5 px-0.5">
        <p className="text-[0.875rem] font-bold text-white truncate">{item.titulo}</p>
        <p className="text-[0.75rem] text-white/70 truncate">
          {item.rotulo ? `${item.rotulo} · ` : ''}
          {item.restanteMin != null ? `${pct}% · faltam ${fmt(item.restanteMin)}` : `${pct}% assistido`}
          {item.totalMin != null ? ` · total ${fmt(item.totalMin)}` : ''}
        </p>
      </div>
    </Link>
  );
}

function Recomecar({ href }: { href: string }) {
  return <a href={`${href.split('?')[0]}?t=0`} className="focusable inline-block text-[0.75rem] text-gold underline px-0.5 pt-0.5">Recomeçar do início</a>;
}

export function ContinuarRow({ items: inicial }: { items: Item[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState(inicial);
  const remover = async (item: Item) => {
    setItems((l) => l.filter((i) => i.id !== item.id));
    try {
      const { data: u } = await supabaseBrowser.auth.getUser();
      if (!u.user || !item.chaves?.length) return;
      await supabaseBrowser.from('user_progress').delete().eq('user_id', u.user.id).eq('perfil_id', perfilIdAtual()).in('content_id', item.chaves);
    } catch { /* some da tela mesmo assim; volta no próximo carregamento se falhar */ }
  };
  const jaVi = async (item: Item) => {
    setItems((l) => l.filter((i) => i.id !== item.id));
    try {
      const { data: u } = await supabaseBrowser.auth.getUser();
      if (!u.user || !item.chaves?.length) return;
      const { data: linhas } = await supabaseBrowser.from('user_progress').select('content_id,duration').eq('user_id', u.user.id).eq('perfil_id', perfilIdAtual()).in('content_id', item.chaves);
      for (const l of (linhas || []) as { content_id: string; duration: number }[]) {
        if (Number(l.duration) > 0) await supabaseBrowser.from('user_progress').update({ watched_time: l.duration }).eq('user_id', u.user.id).eq('perfil_id', perfilIdAtual()).eq('content_id', l.content_id);
      }
    } catch { /* some da tela; volta no próximo carregamento se falhar */ }
  };
  if (items.length === 0) return null;
  const roda = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (el && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); el.scrollLeft += e.deltaY; }
  };
  return (
    <div ref={ref} onWheel={roda} className="flex gap-2 md:gap-3 overflow-x-auto px-3 pb-2 py-3 rounded-lg bg-gradient-to-r from-[#1D4E7A]/25 to-transparent border-l-2 border-gold/70 ml-1" style={{ scrollSnapType: 'x proximity' }}>
      {items.map((item) => (
        <div key={item.id} data-carousel-card="true" className="shrink-0 w-[78vw] sm:w-[44vw] md:w-[31vw] lg:w-[27vw] xl:w-[24vw]" style={{ scrollSnapAlign: 'start' }}>
          <Cartao item={item} />
          <div className="flex items-center justify-between gap-2">
            <Recomecar href={item.href} />
            <button type="button" onClick={() => jaVi(item)} aria-label={`Marcar ${item.titulo} como assistido`} className="focusable text-[0.75rem] text-white/60 hover:text-white px-1 pt-0.5">✓ Já vi</button>
            <button type="button" onClick={() => remover(item)} aria-label={`Remover ${item.titulo} de Continuar assistindo`} className="focusable text-[0.75rem] text-white/60 hover:text-white px-1 pt-0.5">✕ Remover</button>
          </div>
        </div>
      ))}
    </div>
  );
}
