'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';
import { perfilIdAtual } from '@/lib/perfilAtivo';

interface Item {
  chave: string; // content_id
  titulo: string;
  sub?: string;
  poster: string | null;
  href: string;
  pct: number;
  quando: string;
}

function quandoTexto(iso: string) {
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (dias <= 0) return 'Hoje';
  if (dias === 1) return 'Ontem';
  if (dias < 30) return `Há ${dias} dias`;
  return new Date(iso).toLocaleDateString('pt-BR');
}

export default function HistoricoPage() {
  const [itens, setItens] = useState<Item[] | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    (async () => {
      const { data: u } = await supabaseBrowser.auth.getUser();
      const uid = u.user?.id;
      if (!uid) return setItens([]);
      setUserId(uid);
      const { data: prog, error } = await supabaseBrowser
        .from('user_progress')
        .select('content_id,watched_time,duration,last_watched')
        .eq('user_id', uid)
        .eq('perfil_id', perfilIdAtual())
        .order('last_watched', { ascending: false })
        .limit(60);
      if (error) {
        setErro('Não foi possível carregar o histórico agora.');
        return setItens([]);
      }
      const lista = prog || [];
      const filmes = lista.map((p) => Number(p.content_id)).filter((n) => n >= 0);
      const eps = lista.map((p) => -Number(p.content_id)).filter((n) => n > 0);
      const [rf, re] = await Promise.all([
        filmes.length ? supabaseBrowser.from('cinema').select('id,titulo,poster,banner').in('id', filmes) : Promise.resolve({ data: [] as any[] }),
        eps.length
          ? supabaseBrowser.from('episodios').select('id_n,titulo,numero_episodio,temporadas(numero_temporada,serie_id)').in('id_n', eps)
          : Promise.resolve({ data: [] as any[] })
      ]);
      const mapF = new Map<number, any>((rf.data || []).map((f: any) => [f.id, f]));
      const mapE = new Map<number, any>((re.data || []).map((e: any) => [e.id_n, e]));
      const idsSeries = Array.from(new Set((re.data || []).map((e: any) => e?.temporadas?.serie_id).filter(Boolean)));
      const { data: ss } = idsSeries.length
        ? await supabaseBrowser.from('series').select('id_n,titulo,capa,poster').in('id_n', idsSeries as number[])
        : { data: [] as any[] };
      const mapS = new Map<number, any>((ss || []).map((s: any) => [s.id_n, s]));

      const out: Item[] = [];
      for (const p of lista) {
        const n = Number(p.content_id);
        const pct = Number(p.duration) > 0 ? Math.min(100, Math.round((Number(p.watched_time) / Number(p.duration)) * 100)) : 0;
        if (n >= 0) {
          const f = mapF.get(n);
          if (f) out.push({ chave: p.content_id, titulo: f.titulo, poster: f.poster || f.banner, href: `/filmes/${f.id}`, pct, quando: quandoTexto(p.last_watched) });
        } else {
          const e = mapE.get(-n);
          const s = e ? mapS.get(e?.temporadas?.serie_id) : null;
          if (e && s) {
            out.push({
              chave: p.content_id,
              titulo: s.titulo,
              sub: `T${e.temporadas?.numero_temporada ?? '?'} E${e.numero_episodio ?? '?'} · ${e.titulo || ''}`,
              poster: s.capa || s.poster,
              href: `/series/${s.id_n}`,
              pct,
              quando: quandoTexto(p.last_watched)
            });
          }
        }
      }
      setItens(out);
    })();
  }, []);

  const remover = async (chave: string) => {
    if (!userId) return;
    setItens((l) => (l || []).filter((i) => i.chave !== chave));
    await supabaseBrowser.from('user_progress').delete().eq('user_id', userId).eq('perfil_id', perfilIdAtual()).eq('content_id', chave);
  };

  const limpar = async () => {
    if (!userId || !confirm('Apagar todo o histórico deste perfil?')) return;
    setItens([]);
    await supabaseBrowser.from('user_progress').delete().eq('user_id', userId).eq('perfil_id', perfilIdAtual());
  };

  return (
    <main className="px-4 md:px-12 pt-8 pb-28 max-w-[900px]">
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-xl font-medium">Meu histórico</h1>
        {itens && itens.length > 0 && (
          <button onClick={limpar} className="focusable text-[0.8125rem] text-white/70 underline">
            Limpar tudo
          </button>
        )}
      </div>
      {itens === null && <p className="text-white/60 text-sm">Carregando…</p>}
      {erro && <p className="text-red-400 text-sm">{erro}</p>}
      {itens && itens.length === 0 && !erro && (
        <div className="text-center py-16 text-white/70">
          <i className="ti ti-history text-5xl block mb-3" aria-hidden="true" />
          <p className="mb-1">Nada por aqui ainda.</p>
          <p className="text-[0.8125rem] mb-5">O que você assistir neste perfil aparece nesta lista.</p>
          <Link href="/filmes" className="focusable inline-block bg-accent text-white text-sm rounded-card px-5 py-2.5">
            Explorar filmes
          </Link>
        </div>
      )}
      <ul className="flex flex-col gap-2">
        {(itens || []).map((i) => (
          <li key={i.chave} className="flex items-center gap-3 bg-card border border-border rounded-card p-2">
            <Link href={i.href} className="focusable flex items-center gap-3 flex-1 min-w-0">
              {i.poster ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={i.poster} alt="" loading="lazy" className="w-[52px] h-[78px] object-cover rounded shrink-0 bg-black" />
              ) : (
                <div className="w-[52px] h-[78px] rounded shrink-0 bg-black" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm truncate">{i.titulo}</p>
                {i.sub && <p className="text-[0.75rem] text-white/60 truncate">{i.sub}</p>}
                <p className="text-[0.6875rem] text-white/50 mt-0.5">
                  {i.quando} · {i.pct >= 95 ? 'Concluído' : `${i.pct}% assistido`}
                </p>
                <div className="h-1 bg-white/15 rounded mt-1.5">
                  <div className="h-1 bg-gold rounded" style={{ width: `${i.pct}%` }} />
                </div>
              </div>
            </Link>
            <button onClick={() => remover(i.chave)} aria-label={`Remover ${i.titulo} do histórico`} className="focusable w-11 h-11 flex items-center justify-center text-white/70">
              <i className="ti ti-trash text-xl" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
