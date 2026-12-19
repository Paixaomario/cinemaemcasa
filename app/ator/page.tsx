import Link from 'next/link';
import { tmdbFetch } from '@/lib/tmdb';
import { supabasePublic } from '@/lib/supabase/server';
import { COLS_CINEMA_LISTA } from '@/lib/colunas';
import { SearchResultsGrid } from '@/components/SearchResultsGrid';
import type { SearchCatalogItem } from '@/lib/types';

export const revalidate = 86400; // 1 dia: poucas chamadas ao TMDB e ao Supabase

// Títulos do nosso catálogo em que o ator/atriz aparece (cruzando pelo id do TMDB).
export default async function AtorPage({ searchParams }: { searchParams: { nome?: string } }) {
  const nome = (searchParams.nome || '').trim().slice(0, 80);
  let itens: SearchCatalogItem[] = [];

  if (nome) {
    const busca = await tmdbFetch(`/search/person?language=pt-BR&query=${encodeURIComponent(nome)}`);
    const pessoa = busca?.results?.[0];
    if (pessoa?.id) {
      const cred = await tmdbFetch(`/person/${pessoa.id}/combined_credits?language=pt-BR`);
      const cast: any[] = cred?.cast || [];
      const filmes = Array.from(new Set(cast.filter((c) => c.media_type === 'movie').map((c) => c.id))).slice(0, 200);
      const series = Array.from(new Set(cast.filter((c) => c.media_type === 'tv').map((c) => c.id))).slice(0, 200);
      const [rf, rs] = await Promise.all([
        filmes.length ? supabasePublic.from('cinema').select(COLS_CINEMA_LISTA).eq('type', 'movie').in('tmdb_id', filmes).limit(60) : Promise.resolve({ data: [] as any[] }),
        series.length ? supabasePublic.from('series').select('id_n,titulo,descricao,genero,ano,poster,capa,banner').in('tmdb_id', series).limit(60) : Promise.resolve({ data: [] as any[] })
      ]);
      itens = [
        ...(rf.data || []).map((f: any) => ({ id: f.id, source_table: 'cinema', source_id: f.id, tipo: 'movie', titulo: f.titulo, descricao: f.description, genero: f.category, ano: f.year, poster: f.poster || f.banner, banner: f.banner, url: f.url })),
        ...(rs.data || []).map((s: any) => ({ id: s.id_n, source_table: 'series', source_id: s.id_n, tipo: 'series', titulo: s.titulo, descricao: s.descricao, genero: s.genero, ano: s.ano, poster: s.capa || s.poster, banner: s.banner, url: null }))
      ];
    }
  }

  return (
    <main className="px-4 md:px-12 pt-8 pb-28">
      <Link href="/busca" className="focusable text-[13px] underline text-white/80">← Voltar</Link>
      <h1 className="text-xl md:text-2xl font-medium my-4">{nome ? `Com ${nome} no catálogo` : 'Ator ou atriz'}</h1>
      {itens.length === 0 ? (
        <p className="text-white/70 text-sm">Não encontramos outros títulos com essa pessoa no seu catálogo.</p>
      ) : (
        <SearchResultsGrid results={itens} />
      )}
    </main>
  );
}
