import Link from 'next/link';
import { buscarFilmesPorCategoria } from '@/lib/catalogoPorCategoria';
import { SearchResultsGrid } from '@/components/SearchResultsGrid';
import { formatarTituloSecao } from '@/lib/titulos';
import { tamanhoTMDB } from '@/lib/exibicao';
import type { SearchCatalogItem } from '@/lib/types';

export const revalidate = 600;

// Página própria de cada gênero: capa de destaque (o título mais bem avaliado) + todos os filmes do gênero.
export default async function GeneroPage({ params }: { params: { nome: string } }) {
  const nome = decodeURIComponent(params.nome).slice(0, 60);
  const { items } = await buscarFilmesPorCategoria(nome, 0, 60, 'nota');
  const lista = items.filter((f) => !/adulto/i.test(String(f.category || '')) || /adulto/i.test(nome));
  const destaque = lista.find((f) => f.backdrop || f.banner) || lista[0];
  const fundo = destaque ? tamanhoTMDB(destaque.backdrop || destaque.banner || destaque.poster, 'w1280') : null;
  const resultados: SearchCatalogItem[] = lista.map((f: any) => ({
    id: f.id, source_table: 'cinema', source_id: f.id, tipo: 'movie', titulo: f.titulo, descricao: f.description,
    genero: f.category, ano: f.year, poster: f.poster || f.banner, banner: f.banner, url: f.url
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
          <p className="text-[0.75rem] tracking-[0.14em] text-gold font-semibold">GÊNERO</p>
          <h1 className="font-titulo font-bold text-[clamp(2rem,5vw,4rem)] leading-tight">{formatarTituloSecao(nome)}</h1>
          {destaque && (
            <Link href={`/filmes/${destaque.id}`} className="focusable inline-block mt-3 rounded-full px-5 py-2 text-[0.875rem] font-semibold text-black bg-gradient-to-b from-[#F6E3A8] to-[#C9A24B]">
              Destaque: {destaque.titulo}
            </Link>
          )}
        </div>
      </div>
      <div className="px-3 md:px-6 pt-5 pb-24 md:pl-[124px]">
        {resultados.length > 0 ? <SearchResultsGrid results={resultados} /> : <p className="text-white/70">Nenhum filme neste gênero ainda.</p>}
        <p className="mt-6"><Link href="/filmes" className="focusable text-white/70 underline text-[0.875rem]">← Todos os filmes</Link></p>
      </div>
    </div>
  );
}
