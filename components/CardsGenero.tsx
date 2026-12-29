import Link from 'next/link';
import { formatarTituloSecao } from '@/lib/titulos';
import type { CardGenero } from '@/lib/generosHome';

// Fileira "Explore por gênero": cards em paisagem com a capa do melhor título de cada gênero.
// Cada card abre a página do gênero (/genero/<nome>). Sem JavaScript no navegador: só links, rápido em TV e celular.
export function CardsGenero({ cards, titulo = 'Explore por gênero', base = '/genero', unidade = 'filmes' }: { cards: CardGenero[]; titulo?: string; base?: string; unidade?: string }) {
  if (cards.length < 3) return null;
  return (
    <section className="secao-tela-cheia py-6 md:py-4" aria-label={titulo}>
      <h2 className="text-[1.25rem] md:text-[1.5rem] lg:text-[1.75rem] font-heading font-bold text-white mb-4 px-3 relative z-[101] pointer-events-none [text-shadow:0_2px_8px_rgba(0,0,0,0.95)]">
        {titulo}
      </h2>
      <div className="flex gap-3 overflow-x-auto px-3 py-3 -my-3" style={{ scrollSnapType: 'x proximity' }}>
        {cards.map((c) => (
          <Link
            key={c.nome}
            data-carousel-card="true"
            href={`${base}/${encodeURIComponent(c.nome)}`}
            className="focusable group relative shrink-0 w-[62vw] sm:w-[40vw] md:w-[26vw] lg:w-[19vw] aspect-video rounded-xl overflow-hidden bg-[#0b1620] border border-white/10 transition-transform duration-200 desk:hover:scale-[1.04]"
            style={{ scrollSnapAlign: 'start' }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.capa} alt="" loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover" />
            <span className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/10" />
            <span className="absolute inset-x-0 bottom-0 p-3">
              <span className="block font-titulo font-bold text-[1.125rem] md:text-[1.25rem] leading-tight text-white [text-shadow:0_2px_8px_rgba(0,0,0,0.9)]">
                {formatarTituloSecao(c.nome)}
              </span>
              <span className="block text-[0.75rem] text-gold font-semibold">{c.total} {c.total === 1 ? unidade.replace(/s$/, '') : unidade}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
