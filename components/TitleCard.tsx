'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { extrairIdYoutube } from '@/lib/videoHelpers';
import { filmesVistos } from '@/lib/vistos';
import { tamanhoTMDB } from '@/lib/exibicao';
import { useDefinirPrevia } from './HeroPreviewContext';
import { seriesComEpisodioNovo } from '@/lib/novidades';
import { SeloEmBreve } from './SeloEmBreve';

// Fila global: no máximo 4 buscas de capa ao mesmo tempo. Antes, cada
// capa sem imagem disparava a sua busca ao montar (centenas de chamadas
// juntas travavam a fila de rede e as capas demoravam a aparecer).
let ativas = 0;
const espera: Array<() => void> = [];
function enfileirar<T>(tarefa: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const rodar = () => {
      ativas++;
      tarefa()
        .then(resolve, reject)
        .finally(() => {
          ativas--;
          espera.shift()?.();
        });
    };
    if (ativas < 4) rodar();
    else espera.push(rodar);
  });
}

interface TitleCardProps {
  href: string;
  assistirHref?: string;
  poster: string | null;
  titulo: string;
  ano?: number | null;
  duracao?: string | null;
  rating?: number | null;
  trailer?: string | null;
  descricao?: string | null;
  classificacao?: string | null;
  categoria?: string | null;
  fundo?: string | null;
  temporadas?: number | null;
  tmdbId?: number | null;
  tipo?: 'movie' | 'series' | null;
  tall?: boolean;
  /** Adicionado há menos de 14 dias (mostra o selo NOVO). */
  novo?: boolean;
  /** 0–100: barra de progresso (Continuar assistindo). */
  progresso?: number | null;
}

// Ícones em SVG embutido (não dependem de nenhuma fonte de ícones
// carregar) — antes usava a fonte Tabler via classe `ti`, que em
// alguns navegadores/redes aparecia como quadrado em vez do ícone real.
function IconeEstrela({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2l2.9 6.26L22 9.27l-5 4.87L18.2 21 12 17.56 5.8 21 7 14.14l-5-4.87 7.1-1.01L12 2z" />
    </svg>
  );
}

// Agente de prévia ao focar — PADRÃO HBO MAX (confirmado por pesquisa):
// a capa em si NÃO toca mais vídeo nenhum — quem tocava vídeo/iframe
// por capa focada sobrecarregava o sistema (um player a mais rodando
// por capa, multiplicando chamadas ao TMDB/Supabase, competindo por
// CPU na TV). Agora, ao focar uma capa, ela só avisa o banner HERO no
// topo da página (via HeroPreviewContext) pra ele mostrar a capa e
// tocar o trailer — sempre um vídeo por vez, rodando só ali.
export function TitleCard({
  href,
  assistirHref,
  poster,
  titulo,
  ano,
  duracao,
  rating,
  trailer,
  descricao,
  classificacao,
  categoria,
  fundo,
  temporadas,
  tmdbId,
  tipo,
  tall,
  novo,
  progresso
}: TitleCardProps) {
  // Série com episódio novo: 1 consulta por sessão, compartilhada (lib/novidades.ts).
  const [visto, setVisto] = useState(false);
  useEffect(() => {
    if (tipo === 'series' || progresso) return;
    const m = href.match(/^\/filmes\/(\d+)/);
    if (!m) return;
    let vivo = true;
    filmesVistos().then((s) => vivo && setVisto(s.has(Number(m[1]))));
    return () => { vivo = false; };
  }, [tipo, href, progresso]);
  const [epNovo, setEpNovo] = useState(false);
  useEffect(() => {
    if (tipo !== 'series') return;
    const id = Number(href.split('/').pop());
    if (!id) return;
    let vivo = true;
    seriesComEpisodioNovo().then((s) => vivo && setEpNovo(s.has(id)));
    return () => { vivo = false; };
  }, [tipo, href]);
  const [posterReforcado, setPosterReforcado] = useState<string | null>(null);
  const [posterOriginalQuebrado, setPosterOriginalQuebrado] = useState(false);
  const [posterReforcadoTambemQuebrado, setPosterReforcadoTambemQuebrado] = useState(false);
  const definirPrevia = useDefinirPrevia();
  const raizRef = useRef<HTMLAnchorElement>(null);
  const [perto, setPerto] = useState(false);

  // Só busca a capa de reforço quando o cartão está perto da tela.
  useEffect(() => {
    const el = raizRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setPerto(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) {
          setPerto(true);
          obs.disconnect();
        }
      },
      { rootMargin: '400px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Cadeia de capas: a do banco → a do TMDB (sob demanda) → o fundo/banner
  // do título. Só depois de TODAS falharem aparece o cartão com o nome
  // (em vez de um quadrado cinza vazio).
  const [fundoQuebrado, setFundoQuebrado] = useState(false);
  const principal = posterReforcadoTambemQuebrado
    ? null
    : (!posterOriginalQuebrado && poster) || posterReforcado;
  const posterFinal = principal || (!fundoQuebrado && fundo ? fundo : null);

  // Busca no TMDB sob demanda, direto no navegador, em DOIS casos: (1)
  // a capa está vazia no banco, OU (2) a capa TEM uma URL, mas ela
  // está quebrada de verdade (link morto) — evita o ícone de imagem
  // quebrada do navegador ficar pra sempre. Roda sem travar a página.
  useEffect(() => {
    const precisaDeReforco = (!poster || posterOriginalQuebrado) && !posterReforcado;
    if (!precisaDeReforco || !tmdbId || !tipo || !perto) return;
    let ativo = true;
    enfileirar(() => fetch(`/api/poster?tmdbId=${tmdbId}&tipo=${tipo}`).then((res) => res.json()))
      .then((data) => {
        if (ativo && data.poster) setPosterReforcado(data.poster);
      })
      .catch(() => {
        // sem pôster disponível nem no TMDB — mantém o quadro vazio
      });
    return () => {
      ativo = false;
    };
  }, [poster, posterOriginalQuebrado, posterReforcado, tmdbId, tipo, perto]);

  const idYoutubeProprio = extrairIdYoutube(trailer);
  const ehVideoDireto = !!trailer && !idYoutubeProprio;

  const aoFocar = () => {
    // Em telas de toque (celular/tablet) não existe "passar o mouse": o
    // toque dispara esse evento, troca o banner e, no iOS, faz o PRIMEIRO
    // toque virar só "hover" — o botão parecia não funcionar.
    // (Na TV o foco do controle remoto NUNCA deve ser ignorado: muitas TVs dizem
    // "hover: none" por não terem mouse, e isso desligava a prévia do trailer.)
    const naTV = typeof document !== 'undefined' && document.documentElement.hasAttribute('data-tv');
    if (!naTV && typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches) return;
    definirPrevia({
      id: href,
      titulo,
      imagem: fundo || posterFinal,
      trailer: ehVideoDireto ? trailer! : idYoutubeProprio ? trailer! : null,
      tmdbId: tmdbId ?? null,
      tipo: tipo ?? null,
      descricao,
      ano,
      duracao: temporadas ? `${temporadas} temporada${temporadas > 1 ? 's' : ''}` : duracao,
      classificacao,
      categoria: categoria ?? null,
      fundo: fundo ?? null
    });
  };
  const aoSair = () => definirPrevia(null);

  return (
    <Link
      ref={raizRef}
      href={href}
      prefetch={false}
      className={`focusable capa-viva relative block overflow-hidden bg-card rounded-[4px] w-full capa-sombra ${
        tall ? 'aspect-[2/3]' : 'aspect-video'
      }`}
      onMouseEnter={aoFocar}
      onMouseLeave={aoSair}
      onFocus={aoFocar}
      onBlur={aoSair}
    >
      {posterFinal ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={tamanhoTMDB(posterFinal, 'w500') ?? undefined}
          alt={titulo}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover"
          onError={() => {
            if (!principal) setFundoQuebrado(true);
            else if (posterFinal === poster) setPosterOriginalQuebrado(true);
            else setPosterReforcadoTambemQuebrado(true);
          }}
        />
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-accent to-card flex items-center justify-center p-2 text-center">
          <span className="text-[0.75rem] md:text-[0.875rem] font-heading font-bold text-white/90 leading-tight line-clamp-4">
            {titulo}
          </span>
        </div>
      )}

      <SeloEmBreve tipo={tipo === 'series' || href.startsWith('/series') ? 'series' : 'movie'} id={Number(href.split('/').pop())} />
      {(epNovo || novo) && (
        <span className="absolute top-1.5 left-0 bg-gold text-black text-[0.625rem] md:text-[0.6875rem] font-extrabold tracking-wide px-2 py-0.5 rounded-r-sm shadow">
          {epNovo ? 'NOVO EPISÓDIO' : 'NOVO'}
        </span>
      )}
      {!visto && !novo && !epNovo && typeof rating === 'number' && rating >= 8.5 && (
        <span className="absolute top-1.5 right-1.5 bg-black/70 border border-gold/70 text-gold text-[0.5625rem] md:text-[0.625rem] font-extrabold tracking-wider px-1.5 py-0.5 rounded">TOP</span>
      )}
      {visto && (
        <span className="absolute top-1.5 right-1.5 bg-black/70 text-gold text-[0.625rem] md:text-[0.6875rem] font-bold px-1.5 py-0.5 rounded" aria-label="Já assistido">✓ Visto</span>
      )}
      {typeof progresso === 'number' && progresso > 0 && (
        <div className="absolute inset-x-0 bottom-0 h-[5px] bg-white/25 z-10" aria-label={`${Math.round(progresso)}% assistido`}>
          <div className="h-full bg-gold" style={{ width: `${Math.min(100, progresso)}%` }} />
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-2 pt-9 pb-2 flex items-center justify-between">
        {ano ? <span className="text-[0.8125rem] leading-none font-bold text-white/90">{ano}</span> : <span />}
        {rating !== null && rating !== undefined && rating > 0 && (
          <span className="flex items-center gap-1 text-[0.8125rem] leading-none font-bold text-gold">
            <IconeEstrela className="w-[11px] h-[11px]" />
            {rating.toFixed(1)}
          </span>
        )}
      </div>
    </Link>
  );
}
