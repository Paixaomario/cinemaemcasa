import Link from 'next/link';
import { supabasePublic } from '@/lib/supabase/server';
import { COLS_SERIE_LISTA } from '@/lib/colunas';
import { SearchResultsGrid } from '@/components/SearchResultsGrid';
import { formatarTituloSecao } from '@/lib/titulos';
import { tamanhoTMDB } from '@/lib/exibicao';
import type { SearchCatalogItem } from '@/lib/types';

export const revalidate = 600;

// Página própria de cada gênero de série: capa de destaque (a série mais bem avaliada) + todas as séries do gênero.
export default async function GeneroSeriesPage({ params }: { params: { nome: string } }) {
  const nome = decodeURIComponent(params.nome).slice(0, 60).replace(/[%,()]/g, ' ').trim();
  const { data } = await supabasePublic
    .from('series')
    .select(COLS_SERIE_LISTA)
    .ilike('genero', `%${nome}%`)
    .order('rating', { ascending: false })
    .limit(80);
  const lista = ((data || []) as any[]).filter((s) => !/adulto/i.test(String(s.genero || '')) || /adulto/i.test(nome));
  const destaque = lista.find((s) => s.banner) || lista[0];
  const fundo = destaque ? tamanhoTMDB(destaque.banner || destaque.capa || destaque.poster, 'w1280') : null;
  const resultados: SearchCatalogItem[] = lista.map((s) => ({
    id: s.id_n, source_table: 'series', source_id: s.id_n, tipo: 'series', titulo: s.titulo, descricao: s.descricao,
    genero: s.genero, ano: s.ano, poster: s.poster || s.capa || s.banner, banner: s.banner, url: null
  }));
  return (
    <div>
      <div className="relative h-[42vh] min-h-[16rem] overflow-hidden">
        {fundo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={fundo} alt="" className="kb absolute inset-0 w-full h-full object-cover" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/55 to-black/10" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/80 to-transparent" />
        <div className="absolute left-5 md:left-[124px] bottom-6 right-5">
          <p className="text-[0.75rem] tracking-[0.14em] text-gold font-semibold">GÊNERO · SÉRIES</p>
          <h1 className="font-titulo font-bold text-[clamp(2rem,5vw,4rem)] leading-tight">{formatarTituloSecao(nome)}</h1>
          {destaque && (
            <Link href={`/series/${destaque.id_n}`} className="focusable inline-block mt-3 rounded-full px-5 py-2 text-[0.875rem] font-semibold text-black bg-gradient-to-b from-[#F6E3A8] to-[#C9A24B]">
              Destaque: {destaque.titulo}
            </Link>
          )}
        </div>
      </div>
      <div className="px-3 md:px-6 pt-5 pb-24 md:pl-[124px]">
        {resultados.length > 0 ? <SearchResultsGrid results={resultados} /> : <p className="text-white/70">Nenhuma série neste gênero ainda.</p>}
        <p className="mt-6"><Link href="/series" className="focusable text-white/70 underline text-[0.875rem]">← Todas as séries</Link></p>
      </div>
    </div>
  );
}
