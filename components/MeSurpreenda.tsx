'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';
import { perfilIdAtual } from '@/lib/perfilAtivo';
import { contemTermoAdulto } from '@/lib/kidsMode';

type Achado = { id: number; titulo: string; ano: number | null; categoria: string; min: number | null };
const TEMPOS = [{ r: 'até 90 min', max: 90 }, { r: '2 horas', max: 125 }, { r: 'sem pressa', max: 9999 }];

// "Me surpreenda": sorteia um filme que o perfil ainda não viu, bem avaliado e que cabe no tempo escolhido.
export function MeSurpreenda() {
  const [aberto, setAberto] = useState(false);
  const [max, setMax] = useState(125);
  const [achado, setAchado] = useState<Achado | null>(null);
  const [vazio, setVazio] = useState(false);
  const [carregando, setCarregando] = useState(false);

  const sortear = async () => {
    setCarregando(true); setVazio(false);
    try {
      const { data: u } = await supabaseBrowser.auth.getUser();
      let vistos = new Set<number>();
      if (u.user) {
        const { data: prog } = await supabaseBrowser.from('user_progress').select('content_id').eq('user_id', u.user.id).eq('perfil_id', perfilIdAtual()).limit(500);
        vistos = new Set((prog || []).map((p) => Number(p.content_id)));
      }
      let q = supabaseBrowser.from('cinema').select('id,titulo,year,category,genre,rating,duration_seconds').eq('type', 'movie').gte('rating', 6.5).limit(200);
      if (max < 9999) q = q.lte('duration_seconds', max * 60);
      const { data } = await q.order('rating', { ascending: false });
      const lista = (data || []).filter((f: any) => !vistos.has(f.id) && !contemTermoAdulto(f.category) && !contemTermoAdulto(f.genre) && !/adulto/i.test(String(f.category || '')));
      if (!lista.length) { setAchado(null); setVazio(true); }
      else {
        const f: any = lista[Math.floor(Math.random() * Math.min(lista.length, 60))];
        setAchado({ id: f.id, titulo: String(f.titulo || '').replace(/\s*\(?\b(19|20)\d{2}\)?\s*$/, ''), ano: f.year ?? null, categoria: String(f.genre || f.category || '').split(/[,/]/)[0].trim(), min: f.duration_seconds ? Math.round(f.duration_seconds / 60) : null });
      }
    } catch { setVazio(true); }
    setCarregando(false);
  };

  return (
    <>
      <button type="button" onClick={() => { setAberto(true); setAchado(null); setVazio(false); }} className="focusable rounded-full bg-gold text-black px-4 py-1.5 text-[0.8125rem] font-bold">
        Me surpreenda
      </button>
      {aberto && typeof document !== 'undefined' && createPortal(
        <div role="dialog" aria-modal="true" aria-label="Me surpreenda" className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4" onClick={() => setAberto(false)}>
          <div className="w-full max-w-[24rem] rounded-2xl border border-gold/40 bg-[#0b0b0b] p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-heading font-bold text-xl text-gold mb-1">Hoje à noite</h2>
            <p className="text-sm text-white/70 mb-3">Quanto tempo você tem?</p>
            <div className="flex flex-wrap justify-center gap-2 mb-4">
              {TEMPOS.map((t) => (
                <button key={t.max} type="button" onClick={() => setMax(t.max)} className={`focusable rounded-full border px-3 py-1.5 text-[0.8125rem] ${max === t.max ? 'border-gold text-gold' : 'border-border text-white/80'}`}>{t.r}</button>
              ))}
            </div>
            <button type="button" onClick={sortear} disabled={carregando} className="focusable w-full rounded-full bg-gold text-black font-bold py-2.5 disabled:opacity-60">{carregando ? 'Sorteando…' : achado ? 'Sortear outro' : 'Sortear um filme'}</button>
            {achado && (
              <div className="mt-4 rounded-xl border border-border bg-black p-4">
                <p className="font-heading font-bold text-lg text-white">{achado.titulo}</p>
                <p className="text-[0.8125rem] text-white/60 mb-3">{[achado.ano, achado.categoria, achado.min ? `${achado.min} min` : ''].filter(Boolean).join(' · ')}</p>
                <Link href={`/filmes/${achado.id}`} className="focusable inline-block rounded-full border border-gold/60 text-gold px-5 py-1.5 text-[0.875rem] font-semibold">Ver detalhes</Link>
              </div>
            )}
            {vazio && <p className="mt-4 text-sm text-white/70">Não achei nada novo nesse tempo. Tente &quot;sem pressa&quot;.</p>}
            <button type="button" onClick={() => setAberto(false)} className="focusable mt-4 text-[0.8125rem] text-white/50">Fechar</button>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
