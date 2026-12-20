'use client';

import { useEffect, useState } from 'react';
import { VoltarAdmin } from '@/components/BotaoTresD';
import { AreaRestrita } from '@/components/AreaRestrita';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';

type Filme = { id: number; titulo: string; poster: string | null; url: string | null; subtitles: any; tmdb_id: number | null; year: number | null; description: string | null };
type Ep = { id_n: number; titulo: string | null; arquivo: string | null; temporada_id: number };

const semLegenda = (s: any) => !s || (typeof s === 'object' && Object.keys(s).length === 0);
const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

async function lerTudo<T>(tabela: string, colunas: string): Promise<T[]> {
  const todos: T[] = [];
  for (let de = 0; de < 20000; de += 1000) {
    const { data } = await supabaseBrowser.from(tabela).select(colunas).range(de, de + 999);
    if (!data || data.length === 0) break;
    todos.push(...(data as T[]));
    if (data.length < 1000) break;
  }
  return todos;
}

export default function CatalogoPage() {
  const router = useRouter();
  const [ok, setOk] = useState<boolean | null>(null);
  const [filmes, setFilmes] = useState<Filme[]>([]);
  const [eps, setEps] = useState<Ep[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [links, setLinks] = useState<Record<number, boolean>>({});
  const [verificando, setVerificando] = useState(0);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabaseBrowser.auth.getUser();
      if (!u.user) return router.push('/login');
      const { data: p } = await supabaseBrowser.from('profiles').select('is_admin').eq('id', u.user.id).maybeSingle();
      setOk(!!p?.is_admin);
      if (!p?.is_admin) return;
      setFilmes(await lerTudo<Filme>('cinema', 'id,titulo,poster,url,subtitles,tmdb_id,year,description'));
      setEps(await lerTudo<Ep>('episodios', 'id_n,titulo,arquivo,temporada_id'));
      setCarregando(false);
    })();
  }, [router]);

  const verificarLinks = async () => {
    const lista = filmes.filter((f) => f.url);
    for (let i = 0; i < lista.length; i += 30) {
      setVerificando(i);
      const res = await fetch('/api/admin/links', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ itens: lista.slice(i, i + 30).map((f) => ({ id: f.id, url: f.url })) })
      });
      const d = await res.json().catch(() => null);
      if (!d?.resultados) break;
      setLinks((prev) => {
        const novo = { ...prev };
        d.resultados.forEach((r: any) => (novo[r.id] = r.ok));
        return novo;
      });
    }
    setVerificando(0);
  };

  if (ok === null) return null;
  if (!ok) return <AreaRestrita />;

  const mapaTmdb = new Map<number, Filme[]>();
  const mapaTitulo = new Map<string, Filme[]>();
  filmes.forEach((f) => {
    if (f.tmdb_id) mapaTmdb.set(f.tmdb_id, [...(mapaTmdb.get(f.tmdb_id) || []), f]);
    const k = `${norm(f.titulo)}-${f.year || ''}`;
    mapaTitulo.set(k, [...(mapaTitulo.get(k) || []), f]);
  });
  const duplicados = [...mapaTmdb.values(), ...mapaTitulo.values()].filter((g) => g.length > 1);
  const vistos = new Set<string>();
  const gruposUnicos = duplicados.filter((g) => {
    const k = g.map((x) => x.id).sort().join(',');
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });

  const grupos: { titulo: string; itens: { id: string; rotulo: string; href?: string }[] }[] = [
    { titulo: 'Filmes sem capa', itens: filmes.filter((f) => !f.poster).map((f) => ({ id: 'p' + f.id, rotulo: f.titulo, href: `/filmes/${f.id}` })) },
    { titulo: 'Filmes sem link de vídeo', itens: filmes.filter((f) => !f.url).map((f) => ({ id: 'u' + f.id, rotulo: f.titulo, href: `/filmes/${f.id}` })) },
    { titulo: 'Filmes sem sinopse', itens: filmes.filter((f) => !f.description).map((f) => ({ id: 'd' + f.id, rotulo: f.titulo, href: `/filmes/${f.id}` })) },
    { titulo: 'Filmes sem legenda', itens: filmes.filter((f) => semLegenda(f.subtitles)).map((f) => ({ id: 'l' + f.id, rotulo: f.titulo, href: `/filmes/${f.id}` })) },
    { titulo: 'Episódios sem arquivo', itens: eps.filter((e) => !e.arquivo).map((e) => ({ id: 'e' + e.id_n, rotulo: `${e.titulo || 'Episódio'} (id ${e.id_n})` })) },
    { titulo: 'Possíveis duplicados (mesmo TMDB ou mesmo título e ano)', itens: gruposUnicos.map((g, i) => ({ id: 'x' + i, rotulo: g.map((x) => `${x.titulo} (id ${x.id})`).join('  ≈  ') })) },
    { titulo: 'Links fora do ar (após verificar)', itens: filmes.filter((f) => links[f.id] === false).map((f) => ({ id: 'k' + f.id, rotulo: f.titulo, href: `/filmes/${f.id}` })) }
  ];

  return (
    <div className="min-h-screen px-6 md:px-10 pt-20 pb-10 max-w-4xl">
      <VoltarAdmin />
      <h1 className="text-3xl font-heading font-bold my-4">Saúde do catálogo</h1>
      {carregando ? (
        <p className="text-textmuted">Lendo o catálogo…</p>
      ) : (
        <>
          <p className="text-sm text-textmuted mb-4">
            {filmes.length} filmes · {eps.length} episódios.{' '}
            <button onClick={verificarLinks} disabled={verificando > 0} className="focusable underline text-gold">
              {verificando > 0 ? `Verificando links… ${verificando}/${filmes.length}` : 'Verificar links dos filmes'}
            </button>
          </p>
          {grupos.map((g) => (
            <details key={g.titulo} className="bg-panel rounded-card mb-3 p-4">
              <summary className="cursor-pointer font-medium">
                {g.titulo} <span className={g.itens.length ? 'text-gold' : 'text-green-400'}>({g.itens.length})</span>
              </summary>
              <ul className="mt-3 flex flex-col gap-1 text-sm max-h-[40vh] overflow-y-auto">
                {g.itens.slice(0, 300).map((it) => (
                  <li key={it.id}>{it.href ? <Link href={it.href} className="underline">{it.rotulo}</Link> : it.rotulo}</li>
                ))}
              </ul>
            </details>
          ))}
        </>
      )}
    </div>
  );
}
