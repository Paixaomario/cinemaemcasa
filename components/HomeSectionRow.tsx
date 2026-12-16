import { HorizontalRow } from './HorizontalRow';
import type { Cinema } from '@/lib/types';

interface Props {
  titulo: string;
  items: Cinema[];
  total?: number | null;
}

// Agente Home: linha horizontal com rolagem (nunca quebra em várias
// linhas) — igual aos streamings oficiais e igual ao padrão já usado
// em Filmes/Séries. Antes usava uma grade que podia quebrar em mais de
// uma linha dependendo da largura da tela; corrigido.
export function HomeSectionRow({ titulo, items, total }: Props) {
  if (items.length === 0) return null;

  return (
    <section className="secao-tela-cheia py-6 md:py-4">
      <h2 className="text-[20px] md:text-[24px] lg:text-[28px] font-heading font-bold text-white mb-4 px-3 relative z-[101] pointer-events-none [text-shadow:0_2px_8px_rgba(0,0,0,0.95)]">
        {titulo}
        {typeof total === 'number' && total > 0 && (
          <span className="ml-3 text-[0.55em] font-sans font-semibold text-gold align-middle">
            {total.toLocaleString('pt-BR')}
          </span>
        )}
      </h2>
      <HorizontalRow
        items={items.map((item) => ({
          id: item.id,
          href: `/filmes/${item.id}`,
          poster: item.poster || item.banner,
          titulo: item.titulo,
          ano: item.year,
          rating: item.rating,
          trailer: item.trailer,
          duracao: item.duration,
          descricao: item.description,
          tmdbId: item.tmdb_id,
          tipo: 'movie',
          categoria: item.category || item.genre,
          fundo: item.backdrop || item.banner
        }))}
      />
    </section>
  );
}
