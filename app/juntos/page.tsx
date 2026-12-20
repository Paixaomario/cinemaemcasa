'use client';

import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { TitleCard } from '@/components/TitleCard';

type Perfil = { id: string; nome: string };
type Item = { chave: string; href: string; titulo: string; poster: string | null; ano: number | null; rating: number | null; tipo: 'movie' | 'series'; nosDois: boolean };

// Dois perfis assistindo juntos: junta as duas "Minha lista" e destaca o que os dois querem ver.
export default function JuntosPage() {
  const [perfis, setPerfis] = useState<Perfil[]>([]);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [itens, setItens] = useState<Item[] | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabaseBrowser.auth.getUser();
      if (!u.user) { setCarregando(false); return; }
      const { data } = await supabaseBrowser.from('perfis_assistindo').select('id,nome').eq('user_id', u.user.id).order('criado_em');
      setPerfis((data || []) as Perfil[]);
      setCarregando(false);
    })();
  }, []);

  const combinar = async () => {
    if (!a || !b || a === b) return;
    setCarregando(true);
    const { data: u } = await supabaseBrowser.auth.getUser();
    const { data: lista } = await supabaseBrowser.from('lista_perfil').select('perfil_id,content_id,content_type').eq('user_id', u.user!.id).in('perfil_id', [a, b]);
    const por = new Map<string, Set<string>>();
    for (const l of (lista || []) as any[]) {
      const k = `${l.content_type === 'series' ? 's' : 'm'}${l.content_id}`;
      if (!por.has(k)) por.set(k, new Set());
      por.get(k)!.add(l.perfil_id);
    }
    const idsF = Array.from(por.keys()).filter((k) => k[0] === 'm').map((k) => Number(k.slice(1)));
    const idsS = Array.from(por.keys()).filter((k) => k[0] === 's').map((k) => Number(k.slice(1)));
    const [rf, rs] = await Promise.all([
      idsF.length ? supabaseBrowser.from('cinema').select('id,titulo,poster,banner,year,rating').in('id', idsF) : Promise.resolve({ data: [] as any[] }),
      idsS.length ? supabaseBrowser.from('series').select('id_n,titulo,poster,capa,ano,rating').in('id_n', idsS) : Promise.resolve({ data: [] as any[] })
    ]);
    const out: Item[] = [
      ...((rf.data || []) as any[]).map((f) => ({ chave: `m${f.id}`, href: `/filmes/${f.id}`, titulo: f.titulo, poster: f.poster || f.banner, ano: f.year, rating: f.rating, tipo: 'movie' as const, nosDois: (por.get(`m${f.id}`)?.size || 0) > 1 })),
      ...((rs.data || []) as any[]).map((s) => ({ chave: `s${s.id_n}`, href: `/series/${s.id_n}`, titulo: s.titulo || '', poster: s.poster || s.capa, ano: s.ano, rating: s.rating, tipo: 'series' as const, nosDois: (por.get(`s${s.id_n}`)?.size || 0) > 1 }))
    ].sort((x, y) => Number(y.nosDois) - Number(x.nosDois));
    setItens(out);
    setCarregando(false);
  };

  const nome = (id: string) => perfis.find((p) => p.id === id)?.nome || '';
  return (
    <div className="px-4 md:px-8 pt-8 pb-28">
      <h1 className="text-[clamp(1.5rem,2.4vw,3rem)] font-heading font-bold mb-1">Assistir juntos</h1>
      <p className="text-white/60 mb-5">Escolha dois perfis: juntamos as duas listas e destacamos o que os dois querem ver.</p>
      {perfis.length < 2 && !carregando ? (
        <p className="text-white/70">Você precisa de pelo menos dois perfis na conta (e estar logado).</p>
      ) : (
        <div className="flex flex-wrap items-center gap-3 mb-6">
          {[[a, setA, 'Perfil 1'], [b, setB, 'Perfil 2']].map(([v, set, rot]: any) => (
            <select key={rot} value={v} onChange={(e) => set(e.target.value)} className="focusable bg-card text-white rounded-card px-3 py-2">
              <option value="">{rot}</option>
              {perfis.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          ))}
          <button onClick={combinar} disabled={!a || !b || a === b} className="focusable bg-gold text-black font-bold rounded-card px-5 py-2 disabled:opacity-40">Combinar listas</button>
        </div>
      )}
      {itens && (itens.length === 0 ? <p className="text-white/70">As listas de {nome(a)} e {nome(b)} estão vazias. Adicione títulos em “Minha lista”.</p> : (
        <>
          <p className="text-gold mb-3">{itens.filter((i) => i.nosDois).length} título(s) nas duas listas · {itens.length} no total</p>
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
            {itens.map((i) => (
              <div key={i.chave} className="relative">
                <TitleCard href={i.href} poster={i.poster} titulo={i.titulo} ano={i.ano} rating={i.rating} tipo={i.tipo} tall />
                {i.nosDois && <span className="absolute top-1.5 left-1.5 bg-gold text-black text-[0.6875rem] font-extrabold px-2 py-0.5 rounded">OS DOIS</span>}
              </div>
            ))}
          </div>
        </>
      ))}
    </div>
  );
}
