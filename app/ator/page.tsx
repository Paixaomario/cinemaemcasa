import Link from 'next/link';
import { tmdbFetch } from '@/lib/tmdb';
import { supabasePublic } from '@/lib/supabase/server';
import { COLS_CINEMA_LISTA } from '@/lib/colunas';
import { SinopseLerMais } from '@/components/SinopseLerMais';
import { SearchResultsGrid } from '@/components/SearchResultsGrid';
import type { SearchCatalogItem } from '@/lib/types';

export const revalidate = 86400; // 1 dia: poucas chamadas ao TMDB e ao Supabase

// Títulos do nosso catálogo em que o ator/atriz aparece (cruzando pelo id do TMDB).
export default async function AtorPage({ searchParams }: { searchParams: { nome?: string } }) {
  const nome = (searchParams.nome || '').trim().slice(0, 80);
  let itens: SearchCatalogItem[] = [];
  let foto: string | null = null;
  let bio = '';
  let nascimento = '';

  if (nome) {
    const busca = await tmdbFetch(`/search/person?language=pt-BR&query=${encodeURIComponent(nome)}`);
    const pessoa = busca?.results?.[0];
    if (pessoa?.id) {
      const det = await tmdbFetch(`/person/${pessoa.id}?language=pt-BR`);
      if (det?.profile_path) foto = `https://image.tmdb.org/t/p/w342${det.profile_path}`;
      else if (pessoa.profile_path) foto = `https://image.tmdb.org/t/p/w342${pessoa.profile_path}`;
      bio = String(det?.biography || '').trim(); // só se existir em português
      nascimento = det?.birthday ? new Date(det.birthday + 'T12:00:00').toLocaleDateString('pt-BR') : '';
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
      <Link href="/busca" className="focusable text-[0.8125rem] underline text-white/80">← Voltar</Link>
      <div className="flex gap-5 items-start my-4">
        {foto && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt={nome} className="w-[clamp(7rem,12vw,14rem)] rounded-card object-cover shrink-0" />
        )}
        <div className="min-w-0">
          <h1 className="text-[clamp(1.5rem,2.6vw,3.2rem)] font-medium">{nome || 'Ator ou atriz'}</h1>
          {nascimento && <p className="text-[clamp(0.9rem,1.1vw,1.4rem)] text-white/60">Nascimento: {nascimento}</p>}
          {bio && <SinopseLerMais texto={bio} className="text-[clamp(1rem,1.3vw,1.7rem)] text-white/85 mt-2 max-w-3xl" />}
          {nome && <p className="text-[clamp(0.9rem,1.1vw,1.4rem)] text-gold mt-2">{itens.length} {itens.length === 1 ? 'título' : 'títulos'} no seu catálogo</p>}
        </div>
      </div>
      {itens.length === 0 ? (
        <p className="text-white/70 text-sm">Não encontramos outros títulos com essa pessoa no seu catálogo.</p>
      ) : (
        <SearchResultsGrid results={itens} />
      )}
    </main>
  );
}
