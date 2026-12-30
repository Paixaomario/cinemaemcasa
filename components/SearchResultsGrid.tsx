import Link from 'next/link';
import type { SearchCatalogItem } from '@/lib/types';
import { SeloEmBreve } from './SeloEmBreve';

interface Props {
  results: SearchCatalogItem[];
}

export function SearchResultsGrid({ results }: Props) {
  if (results.length === 0) return null;

  // Grade responsiva: 3 colunas no celular (varias linhas, sem rolagem lateral),
  // crescendo conforme a largura da tela, ate 8 colunas em TV/monitor grande.
  // Celular (< md): lista com sinopse e atalhos, separada por uma linha dourada fina. Computador/TV (md+): grade de capas;
  // ao passar o mouse (ou com o foco do controle remoto) a capa mostra título, nota e um resumo da sinopse.
  return (
    <>
      <ul className="md:hidden">
        {results.map((r) => (
          <ResultLinha key={`${r.source_table}-${r.source_id}`} item={r} />
        ))}
      </ul>
      <div className="hidden md:grid md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-2 md:gap-3">
        {results.map((r) => (
          <ResultCard key={`${r.source_table}-${r.source_id}`} item={r} />
        ))}
      </div>
    </>
  );
}

function resumo(t: string | null, max: number) {
  const x = (t || '').replace(/\s+/g, ' ').trim();
  return x.length > max ? `${x.slice(0, max).replace(/\s+\S*$/, '')}…` : x;
}

function ResultLinha({ item }: { item: SearchCatalogItem }) {
  const ehSerie = item.tipo === 'series';
  const detalhe = ehSerie ? `/series/${item.source_id}` : `/filmes/${item.source_id}`;
  const sinopse = resumo(item.descricao, 220);
  return (
    <li className="flex gap-3 py-3.5 border-b border-[#E8C97A]/25 last:border-b-0">
      <Link href={detalhe} className="focusable relative shrink-0 w-24 aspect-[2/3] rounded-card overflow-hidden bg-card shadow-card">
        {item.poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.poster} alt={item.titulo || ''} loading="lazy" className="w-full h-full object-cover" />
        ) : (
          <span className="flex w-full h-full items-center justify-center p-2 text-center text-[0.75rem] text-white/80 bg-gradient-to-b from-[#1D4E7A]/60 to-black">{item.titulo}</span>
        )}
        <SeloEmBreve tipo={ehSerie ? 'series' : 'movie'} id={Number(item.source_id)} />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-[1rem] leading-tight">
          {item.titulo}
          <span className="ml-2 align-middle rounded border border-white/30 px-1.5 py-px text-[0.625rem] font-bold tracking-wider text-white/80">{ehSerie ? 'SÉRIE' : 'FILME'}</span>
        </p>
        <p className="text-[0.8125rem] text-textmuted">{[item.ano, item.genero?.split(',')[0]?.trim()].filter(Boolean).join(' · ')}</p>
        {sinopse && <p className="text-[0.8125rem] text-white/80 mt-1.5 mb-2 leading-snug line-clamp-3">{sinopse}</p>}
        <div className="flex gap-2">
          <Link href={ehSerie ? detalhe : `${detalhe}/assistir`} className="focusable rounded-lg bg-accent text-white text-[0.8125rem] font-medium px-3 py-1.5">
            <i className="ti ti-player-play mr-1" aria-hidden="true" />{ehSerie ? 'Ver episódios' : 'Assistir'}
          </Link>
          <Link href={detalhe} className="focusable rounded-lg border border-white/25 text-[0.8125rem] px-3 py-1.5">Detalhes</Link>
        </div>
      </div>
    </li>
  );
}

function ResultCard({ item, className }: { item: SearchCatalogItem; className?: string }) {
  const ehSerie = item.tipo === 'series';
  const href = ehSerie ? `/series/${item.source_id}` : `/filmes/${item.source_id}`;
  return (
    <Link
      href={href}
      className={`focusable group relative block rounded-card overflow-hidden bg-card shadow-card w-full aspect-[2/3] ${className || ''}`}
    >
      {item.poster ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.poster} alt={item.titulo || ''} loading="lazy" className="w-full h-full object-cover" />
      ) : (
        <span className="flex w-full h-full items-center justify-center p-2 text-center text-[0.75rem] text-white/80 bg-gradient-to-b from-[#1D4E7A]/60 to-black">
          {item.titulo}
        </span>
      )}
      <span
        className={`pointer-events-none absolute top-[0.45rem] left-[0.45rem] rounded-full px-2 py-[0.15rem] text-[clamp(0.6rem,0.7vw,0.95rem)] font-extrabold tracking-[0.06em] ${
          ehSerie ? 'bg-[rgba(232,201,122,0.95)] text-[#111] border border-black/20' : 'bg-[rgba(29,78,122,0.92)] text-white border border-white/30'
        }`}
      >
        {ehSerie ? 'SÉRIE' : 'FILME'}
      </span>
      <SeloEmBreve tipo={ehSerie ? 'series' : 'movie'} id={Number(item.source_id)} />
      <span className="pointer-events-none absolute inset-0 flex flex-col justify-end gap-1 bg-gradient-to-t from-black/95 via-black/80 to-black/40 p-2.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 group-focus:opacity-100">
        <span className="text-[clamp(0.75rem,0.9vw,1.15rem)] font-semibold leading-tight">{item.titulo}</span>
        <span className="text-[clamp(0.65rem,0.75vw,1rem)] text-textmuted">{[item.ano, item.genero?.split(',')[0]?.trim()].filter(Boolean).join(' · ')}</span>
        {item.descricao && <span className="text-[clamp(0.65rem,0.75vw,1rem)] text-white/85 leading-snug line-clamp-5">{resumo(item.descricao, 200)}</span>}
        <span className="text-[clamp(0.65rem,0.75vw,1rem)] text-gold font-medium">▶ Ver detalhes</span>
      </span>
    </Link>
  );
}
