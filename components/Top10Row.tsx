'use client';

import { TitleCard } from './TitleCard';
import type { ItemTop10 } from '@/lib/top10';

// Linha "Top 10" — capas numeradas de 1 a 10 (número grande, em
// contorno dourado, atrás da capa), igual aos grandes streamings.
export function Top10Row({ items }: { items: ItemTop10[] }) {
  if (items.length === 0) return null;

  return (
    <div
      className="flex gap-1 overflow-x-auto overflow-y-visible px-3 py-[calc(var(--card-w,31vw)*0.3)] -my-[calc(var(--card-w,31vw)*0.3)]"
      onWheel={(e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          e.preventDefault();
          e.currentTarget.scrollLeft += e.deltaY;
        }
      }}
    >
      {items.map((item) => (
        <div
          key={`${item.tipo}-${item.id}`}
          data-carousel-card="true"
          className="relative shrink-0 pl-[calc(var(--card-w,31vw)*0.42)]"
        >
          <span
            aria-hidden="true"
            className="absolute left-0 bottom-0 font-heading font-black leading-[0.8] select-none pointer-events-none tracking-[-0.08em]"
            style={{
              fontSize: 'calc(var(--card-w, 31vw) * 0.95)',
              color: 'transparent',
              WebkitTextStroke: '3px #E8C97A'
            }}
          >
            {item.posicao}
          </span>
          <div className="poster-card-width relative">
            <TitleCard
              href={item.href}
              poster={item.poster}
              titulo={item.titulo}
              ano={item.ano}
              rating={item.rating}
              trailer={item.trailer}
              duracao={item.duracao}
              descricao={item.descricao}
              tmdbId={item.tmdbId}
              tipo={item.tipo}
              categoria={item.categoria}
              fundo={item.fundo}
              tall
            />
            {item.vistoPor && item.vistoPor >= 2 ? (
              <p className="mt-1 text-center text-[clamp(0.7rem,0.8vw,1.1rem)] text-gold/90">
                <i className="ti ti-eye" aria-hidden="true" /> visto por {item.vistoPor} pessoas
              </p>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}
