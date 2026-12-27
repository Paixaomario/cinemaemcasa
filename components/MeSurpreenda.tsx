'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';
import { perfilIdAtual } from '@/lib/perfilAtivo';
import { contemTermoAdulto } from '@/lib/kidsMode';
import { useTravarFundo } from '@/hooks/useTravarFundo';
import { tamanhoTMDB } from '@/lib/exibicao';

type Achado = { id: number; titulo: string; ano: number | null; categoria: string; min: number | null; capa: string; sinopse: string };
const TEMPOS = [{ r: 'até 90 min', max: 90 }, { r: '2 horas', max: 125 }, { r: 'sem pressa', max: 9999 }];

// "Me surpreenda": sorteia um filme que o perfil ainda não viu, bem avaliado e que cabe no tempo escolhido.
export function MeSurpreenda() {
  const [aberto, setAberto] = useState(false);
  const [max, setMax] = useState(125);
  const [achado, setAchado] = useState<Achado | null>(null);
  const [vazio, setVazio] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [embaralhando, setEmbaralhando] = useState(false);
  const [capaTroca, setCapaTroca] = useState('');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);
  useTravarFundo(aberto, caixa);

  const sortear = async () => {
    setCarregando(true); setVazio(false);
    try {
      const { data: u } = await supabaseBrowser.auth.getUser();
      let vistos = new Set<number>();
      if (u.user) {
        const { data: prog } = await supabaseBrowser.from('user_progress').select('content_id').eq('user_id', u.user.id).eq('perfil_id', perfilIdAtual()).limit(500);
        vistos = new Set((prog || []).map((p) => Number(p.content_id)));
      }
      let q = supabaseBrowser.from('cinema').select('id,titulo,year,category,genre,rating,duration_seconds,poster,banner,description').eq('type', 'movie').gte('rating', 6.5).limit(200);
      if (max < 9999) q = q.lte('duration_seconds', max * 60);
      const { data } = await q.order('rating', { ascending: false });
      const lista = (data || []).filter((f: any) => !vistos.has(f.id) && !contemTermoAdulto(f.category) && !contemTermoAdulto(f.genre) && !/adulto/i.test(String(f.category || '')));
      if (!lista.length) { setAchado(null); setVazio(true); }
      else {
        const sorteaveis = lista.slice(0, 60) as any[];
        const f = sorteaveis[Math.floor(Math.random() * sorteaveis.length)];
        const final: Achado = {
          id: f.id,
          titulo: String(f.titulo || '').replace(/\s*\(?\b(19|20)\d{2}\)?\s*$/, ''),
          ano: f.year ?? null,
          categoria: String(f.genre || f.category || '').split(/[,/]/)[0].trim(),
          min: f.duration_seconds ? Math.round(f.duration_seconds / 60) : null,
          capa: String(f.poster || f.banner || ''),
          sinopse: String(f.description || '').trim()
        };
        // embaralha: as capas trocam cada vez mais devagar até parar no filme sorteado
        const capas = sorteaveis.map((x) => String(x.poster || x.banner || '')).filter(Boolean);
        const reduzido = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        timers.current.forEach(clearTimeout); timers.current = [];
        setAchado(null); setEmbaralhando(true);
        if (reduzido || capas.length < 3) { setAchado(final); setEmbaralhando(false); }
        else {
          let atraso = 0, passo = 70;
          for (let i = 0; i < 16; i++) {
            atraso += passo; passo = Math.round(passo * 1.16);
            const c = capas[Math.floor(Math.random() * capas.length)];
            timers.current.push(setTimeout(() => setCapaTroca(c), atraso));
          }
          timers.current.push(setTimeout(() => { setAchado(final); setEmbaralhando(false); }, atraso + 250));
        }
      }
    } catch { setVazio(true); }
    setCarregando(false);
  };

  return (
    <>
      <button type="button" onClick={() => { timers.current.forEach(clearTimeout); setAberto(true); setAchado(null); setVazio(false); setEmbaralhando(false); }} className="focusable rounded-full bg-gold text-black px-4 py-1.5 text-[0.8125rem] font-bold">
        Me surpreenda
      </button>
      {aberto && typeof document !== 'undefined' && createPortal(
        <div role="dialog" aria-modal="true" aria-label="Me surpreenda" className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4" onClick={() => setAberto(false)}>
          <div ref={caixa} className="w-full max-w-[26rem] rounded-2xl border border-gold/40 bg-[#0b0b0b] p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-heading font-bold text-xl text-gold mb-1">Hoje à noite</h2>
            <p className="text-sm text-white/70 mb-3">Quanto tempo você tem?</p>
            <div className="flex flex-wrap justify-center gap-2 mb-4">
              {TEMPOS.map((t) => (
                <button key={t.max} type="button" onClick={() => setMax(t.max)} className={`focusable rounded-full border px-3 py-1.5 text-[0.8125rem] ${max === t.max ? 'border-gold text-gold' : 'border-border text-white/80'}`}>{t.r}</button>
              ))}
            </div>
            <button type="button" onClick={sortear} disabled={carregando || embaralhando} className="focusable w-full rounded-full bg-gold text-black font-bold py-2.5 disabled:opacity-60">{carregando || embaralhando ? 'Sorteando…' : achado ? 'Sortear outro' : 'Sortear um filme'}</button>
            {embaralhando && (
              <div className="mt-4 flex justify-center" aria-live="polite">
                <div className="relative w-[9.5rem] aspect-[2/3] rounded-xl overflow-hidden capa-sombra bg-black animate-pulse">
                  {capaTroca && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={capaTroca} src={tamanhoTMDB(capaTroca, 'w342') ?? capaTroca} alt="" className="absolute inset-0 w-full h-full object-cover" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                </div>
              </div>
            )}
            {achado && !embaralhando && (
              <div className="mt-4 rounded-xl border border-gold/30 bg-black p-4 text-left [animation:cecPop_0.45s_ease-out_both]">
                <div className="flex gap-4">
                  {achado.capa && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={tamanhoTMDB(achado.capa, 'w342') ?? achado.capa} alt={achado.titulo} className="w-[7.5rem] shrink-0 aspect-[2/3] object-cover rounded-lg capa-sombra" />
                  )}
                  <div className="min-w-0">
                    <p className="font-heading font-bold text-lg text-white leading-tight">{achado.titulo}</p>
                    <p className="text-[0.8125rem] text-white/60 mb-2">{[achado.ano, achado.categoria, achado.min ? `${achado.min} min` : ''].filter(Boolean).join(' · ')}</p>
                    {achado.sinopse && <p className="text-[0.8125rem] text-white/80 line-clamp-3">{achado.sinopse}</p>}
                  </div>
                </div>
                <div className="text-center mt-3">
                  <Link href={`/filmes/${achado.id}`} onClick={() => setAberto(false)} className="focusable inline-block rounded-full bg-gold text-black px-6 py-2 text-[0.875rem] font-bold">Ver detalhes</Link>
                </div>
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
