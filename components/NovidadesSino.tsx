'use client';

import { useEffect, useState } from 'react';
import { AtivarAvisos } from './AtivarAvisos';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';

interface Novo {
  id: number;
  titulo: string;
  created_at: string;
  href?: string;
  capa?: string | null;
  tipo?: 'filme' | 'serie';
}

const VISTO = 'novidades_visto_em';

function tempoAtras(iso: string) {
  const h = Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000);
  if (h < 1) return 'agora há pouco';
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'ontem' : `há ${d} dias`;
}

// Sino de novidades: filmes cadastrados nas últimas 24 horas. A bolinha
// mostra quantos chegaram desde a última vez que você abriu o sino.
// Uma única consulta leve por sessão (plano gratuito).
export function NovidadesSino() {
  const pathname = usePathname();
  const [itens, setItens] = useState<Novo[]>([]);
  const [aberto, setAberto] = useState(false);
  const [vistoEm, setVistoEm] = useState(0);
  const [vistosIds, setVistosIds] = useState<string[]>([]);
  const [, setRelogio] = useState(0);
  const [filtro, setFiltro] = useState<'todos' | 'filme' | 'serie' | 'pedido'>('todos');
  const [pedidos, setPedidos] = useState<{ id: string; titulo: string }[]>([]);

  // Pedidos de título já atendidos (aviso único por pedido)
  useEffect(() => {
    if (pathname.includes('/assistir') || pathname.startsWith('/login')) return;
    (async () => {
      try {
        const { data: u } = await supabaseBrowser.auth.getUser();
        if (!u.user) return;
        const { data } = await supabaseBrowser.from('pedidos_titulo').select('id,titulo').eq('user_id', u.user.id).eq('status', 'atendido').order('criado_em', { ascending: false }).limit(5);
        const vistos: string[] = JSON.parse(localStorage.getItem('pedidos_vistos') || '[]');
        setPedidos(((data || []) as any[]).filter((p) => !vistos.includes(p.id)));
      } catch { /* tabela ausente ou sem login */ }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const marcarPedidoVisto = (id: string) => {
    setPedidos((l) => l.filter((p) => p.id !== id));
    try {
      const vistos: string[] = JSON.parse(localStorage.getItem('pedidos_vistos') || '[]');
      localStorage.setItem('pedidos_vistos', JSON.stringify([...vistos, id].slice(-100)));
    } catch { /* ignora */ }
  };

  const oculto = pathname.includes('/assistir') || pathname.startsWith('/login') || pathname.startsWith('/perfil') || pathname.startsWith('/redefinir');

  useEffect(() => {
    if (oculto) return;
    try {
      setVistoEm(Number(localStorage.getItem(VISTO) || 0));
      setVistosIds(JSON.parse(localStorage.getItem('novidades_vistos_ids') || '[]'));
      const cache = sessionStorage.getItem('novidades_cache_v3');
      if (cache) {
        const { ate, lista } = JSON.parse(cache);
        if (Date.now() < ate) return setItens((lista as Novo[]).filter((i) => Date.now() - +new Date(i.created_at) < 24 * 3_600_000));
      }
    } catch {
      // segue sem cache
    }
    const limite = new Date(Date.now() - 24 * 3_600_000).toISOString();
    (async () => {
      const { data: filmes } = await supabaseBrowser
        .from('cinema')
        .select('id,titulo,created_at,poster,banner')
        .eq('type', 'movie')
        .gte('created_at', limite)
        .order('created_at', { ascending: false })
        .limit(10);
      const lista: Novo[] = ((filmes || []) as Novo[]).map((f: any) => ({ ...f, capa: f.poster || f.banner, tipo: 'filme' as const, href: `/filmes/${f.id}` }));

      // Episódios novos (agrupados por série) e séries novas
      try {
        const { data: eps } = await supabaseBrowser
          .from('episodios')
          .select('temporada_id,created_at')
          .gte('created_at', limite)
          .order('created_at', { ascending: false })
          .limit(60);
        const tempIds = Array.from(new Set((eps || []).map((e: any) => e.temporada_id).filter(Boolean)));
        if (tempIds.length) {
          const { data: temps } = await supabaseBrowser.from('temporadas').select('id_n,serie_id').in('id_n', tempIds.slice(0, 40));
          const serieDaTemp = new Map((temps || []).map((t: any) => [t.id_n, t.serie_id]));
          const porSerie = new Map<number, { n: number; em: string }>();
          (eps || []).forEach((e: any) => {
            const sid = serieDaTemp.get(e.temporada_id);
            if (!sid) return;
            const atual = porSerie.get(sid);
            porSerie.set(sid, { n: (atual?.n || 0) + 1, em: atual?.em || e.created_at });
          });
          const ids = Array.from(porSerie.keys()).slice(0, 8);
          if (ids.length) {
            const { data: series } = await supabaseBrowser.from('series').select('id_n,titulo,poster,capa').in('id_n', ids);
            (series || []).forEach((sr: any) => {
              const info = porSerie.get(sr.id_n)!;
              lista.push({
                id: 100000 + sr.id_n,
                titulo: `${sr.titulo} — ${info.n} ${info.n === 1 ? 'episódio novo' : 'episódios novos'}`,
                created_at: info.em,
                href: `/series/${sr.id_n}`,
                capa: sr.poster || sr.capa,
                tipo: 'serie'
              });
            });
          }
        }
      } catch {
        // sem episódios novos
      }
      lista.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
      {
        setItens(lista);
        try {
          sessionStorage.setItem('novidades_cache_v3', JSON.stringify({ ate: Date.now() + 600_000, lista }));
        } catch {
          // ignora
        }
      }
    })();
  }, [oculto]);

  if (oculto) return null;

  const chaveItem = (i: Novo) => `${i.tipo || 'filme'}-${i.id}-${i.created_at}`;
  const novos = itens.filter((i) => !vistosIds.includes(chaveItem(i))).length + pedidos.filter((p) => !vistosIds.includes(`pedido-${p.id}`)).length;

  // Abre: marca TUDO que está na lista como visto (a bolinha zera e não volta a "travar" em um número).
  const marcarTudoVisto = () => {
    const ids = [...itens.map(chaveItem), ...pedidos.map((p) => `pedido-${p.id}`)];
    const novo = Array.from(new Set([...vistosIds, ...ids])).slice(-200);
    setVistosIds(novo);
    try { localStorage.setItem('novidades_vistos_ids', JSON.stringify(novo)); } catch { /* ignora */ }
  };

  // Fecha sozinho em 10 s (tempo de ver as novidades) e ao tocar fora; relógio interno atualiza o "há X h".
  useEffect(() => {
    if (!aberto) return;
    const fechar = setTimeout(() => setAberto(false), 10_000);
    const relogio = setInterval(() => setRelogio((n) => n + 1), 30_000);
    const fora = (e: Event) => { if (!(e.target as HTMLElement | null)?.closest?.('[data-sino]')) setAberto(false); };
    document.addEventListener('pointerdown', fora, true);
    return () => { clearTimeout(fechar); clearInterval(relogio); document.removeEventListener('pointerdown', fora, true); };
  }, [aberto, filtro]); // mexer nos filtros reinicia os 10 s

  const alternar = () => {
    setAberto((v) => !v);
    if (!aberto) {
      marcarTudoVisto();
      const agora = Date.now();
      setVistoEm(agora);
      try {
        localStorage.setItem(VISTO, String(agora));
      } catch {
        // ignora
      }
    }
  };

  return (
    <div data-sino className="fixed top-3 right-3 z-[120]">
      <button
        onClick={alternar}
        aria-label="Novidades"
        className="focusable relative w-11 h-11 rounded-full bg-black/60 backdrop-blur flex items-center justify-center text-white"
      >
        <i className="ti ti-bell text-lg" aria-hidden="true" />
        {novos > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-gold text-black text-[0.6875rem] font-bold flex items-center justify-center">
            {novos}
          </span>
        )}
      </button>
      {aberto && (
        <div className="absolute right-0 mt-2 w-[clamp(310px,26vw,640px)] max-w-[calc(100vw-24px)] max-h-[70vh] overflow-y-auto bg-panel border border-border rounded-card p-2 shadow-[0_6px_24px_rgba(0,0,0,0.7)]">
          <p className="text-[0.75rem] text-textmuted px-2 py-1">Chegou nas últimas 24 horas</p>
          <div className="flex gap-1.5 px-2 pb-2 flex-wrap" role="tablist" aria-label="Filtrar novidades">
            {([['todos', 'Tudo'], ['filme', 'Filmes'], ['serie', 'Séries'], ['pedido', 'Pedidos']] as const).map(([k, rot]) => (
              <button key={k} type="button" role="tab" aria-selected={filtro === k} onClick={() => setFiltro(k)} className={`focusable text-[0.75rem] rounded-full px-3 py-1 border ${filtro === k ? 'bg-gold text-black border-gold font-bold' : 'border-white/25 text-white/80'}`}>{rot}</button>
            ))}
          </div>
          {(filtro === 'todos' || filtro === 'pedido') && pedidos.map((p) => (
            <Link key={p.id} href={`/busca`} onClick={() => { marcarPedidoVisto(p.id); setAberto(false); }} className="focusable flex items-center gap-3 px-2 py-2 text-[0.8125rem] text-white rounded hover:bg-white/10 border-b border-white/10">
              <i className="ti ti-circle-check text-2xl text-green-400 shrink-0" aria-hidden="true" />
              <span className="leading-snug">Seu pedido &ldquo;{p.titulo}&rdquo; foi adicionado! Procure na busca.</span>
            </Link>
          ))}
          {itens.filter((i) => filtro === 'todos' || (filtro === 'serie' ? i.tipo === 'serie' : filtro === 'filme' ? i.tipo !== 'serie' : false)).length === 0 && (filtro !== 'todos' && filtro !== 'pedido' || pedidos.length === 0) && <p className="text-[0.8125rem] px-2 py-2 text-white/70">Nada novo por enquanto.</p>}
          {itens.filter((i) => filtro === 'todos' || (filtro === 'serie' ? i.tipo === 'serie' : filtro === 'filme' ? i.tipo !== 'serie' : false)).map((i) => (
            <Link key={i.id} href={i.href || `/filmes/${i.id}`} onClick={() => setAberto(false)} className="focusable flex items-center gap-3 px-2 py-2 text-[clamp(0.8125rem,1.1vw,1.5rem)] text-white rounded hover:bg-white/10">
              {i.capa ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={i.capa} alt="" loading="lazy" className="w-[44px] h-[66px] object-cover rounded shrink-0 bg-black" />
              ) : (
                <div className="w-[44px] h-[66px] rounded shrink-0 bg-black flex items-center justify-center text-white/40">
                  <i className="ti ti-movie text-xl" aria-hidden="true" />
                </div>
              )}
              <span className="min-w-0">
                <span className="block leading-snug line-clamp-2">{i.titulo}</span>
                <span className="block text-[0.6875rem] text-textmuted mt-0.5">
                  {i.tipo === 'serie' ? 'Série' : 'Filme'} · {tempoAtras(i.created_at)}
                </span>
              </span>
            </Link>
          ))}
          <AtivarAvisos />
        </div>
      )}
    </div>
  );
}
