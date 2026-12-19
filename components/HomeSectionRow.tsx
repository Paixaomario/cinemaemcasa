import { HorizontalRow } from './HorizontalRow';
import { ehNovo } from '@/lib/novidades';
import type { Cinema } from '@/lib/types';
import { formatarTituloSecao } from '@/lib/titulos';
import { normalizar } from '@/lib/categorias';

interface Props {
  titulo: string;
  items: Cinema[];
  total?: number | null;
  /** 'neon' = destaque estilo Netflix (seção programada, ex.: Natal). */
  destaque?: string | null;
}

// Agente Home: linha horizontal com rolagem (nunca quebra em várias
// linhas) — igual aos streamings oficiais e igual ao padrão já usado
// em Filmes/Séries. Antes usava uma grade que podia quebrar em mais de
// uma linha dependendo da largura da tela; corrigido.
export function HomeSectionRow({ titulo, items, total, destaque: destaqueRecebido }: Props) {
  if (items.length === 0) return null;
  // Seção de Natal sempre ganha o layout natalino (a programação define quando aparece).
  const destaque = destaqueRecebido || (normalizar(titulo).includes('natal') ? 'natal' : null);

  return (
    <section className={`secao-tela-cheia py-6 md:py-4 ${destaque === 'neon' ? 'secao-neon' : ''} ${destaque === 'natal' ? 'secao-natal' : ''}`}>
      <h2 className="text-[1.25rem] md:text-[1.5rem] lg:text-[1.75rem] font-heading font-bold text-white mb-4 px-3 relative z-[101] pointer-events-none [text-shadow:0_2px_8px_rgba(0,0,0,0.95)]">
        {destaque === 'neon' && <span aria-hidden="true" className="mr-2">✨</span>}
        {destaque === 'natal' && <span aria-hidden="true" className="mr-2 not-italic">🎄</span>}
        {formatarTituloSecao(titulo)}
        {typeof total === 'number' && total > 0 && (
          <span className="ml-3 text-[0.55em] font-sans font-semibold text-gold align-middle">
            {total.toLocaleString('pt-BR')}
          </span>
        )}
        {destaque === 'natal' && (
          <span className="ml-3 align-middle text-[0.5em] font-sans font-bold tracking-widest text-[#ffd9d9] bg-[#9b1c1c]/80 border border-[#ffd9d9]/40 rounded-full px-3 py-1">
            ESPECIAL DE NATAL 🎁
          </span>
        )}
      </h2>
      {destaque === 'natal' && (
        <>
          <p className="natal-sub">A lareira está acesa, a árvore brilha — hora de reunir a família e escolher o filme da noite.</p>
          <div className="natal-enfeites" aria-hidden="true"><span>🔔</span><span>⭐</span></div>
        </>
      )}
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
          fundo: item.backdrop || item.banner,
          novo: ehNovo(item.created_at)
        }))}
      />
    </section>
  );
}
