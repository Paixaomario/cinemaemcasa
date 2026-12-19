import Link from 'next/link';
import type { SearchCatalogItem } from '@/lib/types';

interface Props {
  results: SearchCatalogItem[];
}

export function SearchResultsGrid({ results }: Props) {
  if (results.length === 0) return null;

  // Grade responsiva: 3 colunas no celular (varias linhas, sem rolagem lateral),
  // crescendo conforme a largura da tela, ate 8 colunas em TV/monitor grande.
  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-2 md:gap-3">
      {results.map((r) => (
        <ResultCard key={`${r.source_table}-${r.source_id}`} item={r} />
      ))}
    </div>
  );
}

function ResultCard({ item, className }: { item: SearchCatalogItem; className?: string }) {
  const href = item.tipo === 'series' ? `/series/${item.source_id}` : `/filmes/${item.source_id}`;
  return (
    <Link
      href={href}
      className={`focusable block rounded-card overflow-hidden bg-card shadow-card w-full aspect-[2/3] ${className || ''}`}
    >
      {item.poster ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.poster} alt={item.titulo || ''} loading="lazy" className="w-full h-full object-cover" />
      ) : (
        <span className="flex w-full h-full items-center justify-center p-2 text-center text-[0.75rem] text-white/80 bg-gradient-to-b from-[#1D4E7A]/60 to-black">
          {item.titulo}
        </span>
      )}
    </Link>
  );
}
