'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { extrairIdYoutube } from '@/lib/videoHelpers';
import { filtroAdultoCliente } from '@/lib/kidsMode';
import { useHeroPreview } from './HeroPreviewContext';
import type { HeroData } from '@/lib/heroEnrichment';
import { corDominante } from '@/lib/corDominante';

interface Props {
  heroes: HeroData[];
}

const TEMPO_CAPA_MS = 10_000;
const TEMPO_SEM_TRAILER_MS = 15_000;
const TEMPO_TRAILER_MAX_MS = 30_000;
const TEMPO_PREVIA_ATE_TRAILER_MS = 400;
const MAX_HISTORICO = 3000;

function IconeSom({ ligado }: { ligado: boolean }) {
  return ligado ? (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5" aria-hidden="true">
      <path d="M11 5 6 9H2v6h4l5 4V5z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5" aria-hidden="true">
      <path d="M11 5 6 9H2v6h4l5 4V5z" />
      <path d="m22 9-6 6M16 9l6 6" />
    </svg>
  );
}

function lerHistorico(chave: string): string[] {
  try {
    const bruto = window.localStorage.getItem(chave);
    const lista = bruto ? JSON.parse(bruto) : [];
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

function gravarHistorico(chave: string, lista: string[]) {
  try {
    window.localStorage.setItem(chave, JSON.stringify(lista.slice(-MAX_HISTORICO)));
  } catch {
    // armazenamento indisponível — segue sem histórico
  }
}

// Agente de Home (banner hero — Home/Filmes/Séries/Minha Lista/Busca).
//
// Padrão HBO Max: o banner fica FIXO no topo (ver wrapper `data-hero-fixo`
// nas páginas) e as categorias rolam por baixo dele.
//  - ROTATIVO (ninguém focado): capa 10s → trailer COM SOM (botão de
//    mudo), sorteando títulos sem repetir (histórico no aparelho) e,
//    quando a lista local acaba, buscando novos títulos aleatórios em
//    /api/hero-aleatorio — sem limite de catálogo.
//  - PRÉVIA: ao focar uma capa, mostra a capa e depois o trailer DAQUELE
//    título.
//  - Com trailer rodando, a sobreposição some e fica só título + categoria
//    pequenos, embaixo à esquerda.
export function HeroBanner({ heroes }: Props) {
  const pathname = usePathname();
  const chaveHistorico = `hero_vistos_${pathname}`;
  const { previa } = useHeroPreview();

  const [lista, setLista] = useState<HeroData[]>(heroes);
  const [atual, setAtual] = useState(0);
  const [mostrandoTrailer, setMostrandoTrailer] = useState(false);
  const [trailerPrevia, setTrailerPrevia] = useState<string | null>(null);
  const [mostrandoTrailerPrevia, setMostrandoTrailerPrevia] = useState(false);
  const [somLigado, setSomLigado] = useState(true);
  const [silenciadoAuto, setSilenciadoAuto] = useState(false);
  const [podeVideo, setPodeVideo] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const vistos = useRef<string[]>([]);
  const buscando = useRef(false);

  useEffect(() => {
    setLista(heroes);
  }, [heroes]);

  // Som automático: tenta ligar o som assim que o trailer entra; se o
  // navegador bloquear (política de autoplay), liga NO MESMO INSTANTE
  // da primeira tecla/clique/toque — na TV, o primeiro aperto do
  // controle remoto já conta.
  useEffect(() => {
    const liberar = () => {
      if (videoRef.current) {
        videoRef.current.muted = false;
        videoRef.current.play().catch(() => {});
      }
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func: 'unMute', args: [] }),
        '*'
      );
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
        '*'
      );
    };
    const eventos = ['keydown', 'pointerdown', 'touchstart'] as const;
    eventos.forEach((ev) => window.addEventListener(ev, liberar, { once: true, passive: true }));
    return () => eventos.forEach((ev) => window.removeEventListener(ev, liberar));
  }, []);

  // Celular: trailer em VÍDEO só no Wi-Fi (economiza dados móveis);
  // em dados móveis fica só a imagem. Computador/TV: sempre vídeo.
  // Navegadores que não informam o tipo de rede (iPhone/Safari) são
  // tratados como dados móveis, por segurança.
  useEffect(() => {
    const avaliar = () => {
      // Android TV / projetor: o decodificador de vídeo é único e fraco; trailers do YouTube travam a navegação e o filme
      if (/androidtv/i.test(navigator.userAgent)) return setPodeVideo(false);
      try { if (localStorage.getItem('cec-economia') === '1') return setPodeVideo(false); } catch { /* ok */ }
      const pc = window.matchMedia('(min-width: 768px)').matches;
      if (pc) return setPodeVideo(true);
      const c = (navigator as Navigator & {
        connection?: { type?: string; saveData?: boolean };
      }).connection;
      setPodeVideo(!!c && !c.saveData && (c.type === 'wifi' || c.type === 'ethernet'));
    };
    avaliar();
    const c = (navigator as Navigator & { connection?: EventTarget }).connection;
    c?.addEventListener?.('change', avaliar);
    return () => c?.removeEventListener?.('change', avaliar);
  }, []);

  // Celular: ao começar a rolar uma linha na horizontal, o som do banner
  // muta sozinho; só volta quando o banner reaparecer na tela.
  useEffect(() => {
    const celular = () => window.matchMedia('(max-width: 767px)').matches;
    const aoRolar = (e: Event) => {
      const alvo = e.target as HTMLElement | null;
      if (celular() && alvo && alvo !== (document as unknown) && alvo.scrollWidth > alvo.clientWidth + 4) {
        setSilenciadoAuto(true);
      }
    };
    document.addEventListener('scroll', aoRolar, { capture: true, passive: true });

    let io: IntersectionObserver | null = null;
    if (rootRef.current && 'IntersectionObserver' in window) {
      let jaSaiu = false;
      io = new IntersectionObserver(
        ([entrada]) => {
          if (!celular()) return;
          if (!entrada.isIntersecting) {
            jaSaiu = true;
            setSilenciadoAuto(true);
          } else if (jaSaiu) {
            jaSaiu = false;
            setSilenciadoAuto(false);
          }
        },
        { threshold: 0.35 }
      );
      io.observe(rootRef.current);
    }
    return () => {
      document.removeEventListener('scroll', aoRolar, { capture: true } as EventListenerOptions);
      io?.disconnect();
    };
  }, []);

  // Primeiro título: aleatório e fora do histórico (muda a cada
  // abertura/retorno).
  useEffect(() => {
    vistos.current = lerHistorico(chaveHistorico);
    const candidatos = heroes.map((_, i) => i).filter((i) => !vistos.current.includes(String(heroes[i].id)));
    const pool = candidatos.length > 0 ? candidatos : heroes.map((_, i) => i);
    if (pool.length > 0) setAtual(pool[Math.floor(Math.random() * pool.length)]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveHistorico]);

  const heroRotativo = lista[atual] ?? lista[0];

  useEffect(() => {
    if (!heroRotativo) return;
    const id = String(heroRotativo.id);
    if (!vistos.current.includes(id)) {
      vistos.current = [...vistos.current, id];
      gravarHistorico(chaveHistorico, vistos.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroRotativo?.id]);

  const avancar = async () => {
    const naoVistos = lista.map((_, i) => i).filter((i) => !vistos.current.includes(String(lista[i].id)));
    if (naoVistos.length > 0) {
      setAtual(naoVistos[Math.floor(Math.random() * naoVistos.length)]);
      return;
    }
    // Lista local esgotada: busca um título novo (filmes) no banco inteiro.
    if (!pathname.startsWith('/series') && !buscando.current) {
      buscando.current = true;
      try {
        const excluir = vistos.current.slice(-300).join(',');
        const filtro =
          (pathname.startsWith('/infantil') ? '&categoria=Infantil' : '') +
          (filtroAdultoCliente() ? '&infantil=1' : '');
        const res = await fetch(`/api/hero-aleatorio?excluir=${encodeURIComponent(excluir)}${filtro}`);
        const data = await res.json();
        if (data.cicloEsgotado) {
          vistos.current = [];
          gravarHistorico(chaveHistorico, []);
        }
        if (data.item) {
          setLista([...lista, data.item as HeroData]);
          setAtual(lista.length);
          buscando.current = false;
          return;
        }
      } catch {
        // sem rede — cai no reinício abaixo
      }
      buscando.current = false;
    }
    vistos.current = [];
    gravarHistorico(chaveHistorico, []);
    setAtual((a) => (lista.length > 1 ? (a + 1) % lista.length : 0));
  };

  const [trailerBuscado, setTrailerBuscado] = useState<{ id: string; key: string } | null>(null);
  useEffect(() => {
    const h = heroRotativo;
    if (!podeVideo || !h || h.trailer || h.trailerYoutube || !h.tmdb_id) return;
    let ativo = true;
    fetch(`/api/trailer?tmdbId=${h.tmdb_id}&tipo=${h.type === 'series' ? 'series' : 'movie'}`)
      .then((r) => r.json())
      .then((d) => ativo && d.key && setTrailerBuscado({ id: String(h.id), key: d.key }))
      .catch(() => {});
    return () => {
      ativo = false;
    };
  }, [heroRotativo?.id, podeVideo]);

  const idYoutubeProprio = extrairIdYoutube(heroRotativo?.trailer);
  const idYoutubeRotativo =
    idYoutubeProprio ||
    heroRotativo?.trailerYoutube ||
    (trailerBuscado && trailerBuscado.id === String(heroRotativo?.id) ? trailerBuscado.key : null);
  const ehVideoDiretoRotativo = !!heroRotativo?.trailer && !idYoutubeProprio;

  // Rotação: pausa por completo enquanto há prévia.
  useEffect(() => {
    setMostrandoTrailer(false);
    if (!heroRotativo || previa) return;
    if (!podeVideo || (!ehVideoDiretoRotativo && !idYoutubeRotativo)) {
      const t = setTimeout(() => avancar(), podeVideo ? TEMPO_SEM_TRAILER_MS : TEMPO_CAPA_MS + 5000);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setMostrandoTrailer(true), TEMPO_CAPA_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroRotativo?.id, previa?.id, podeVideo]);

  useEffect(() => {
    if (!mostrandoTrailer || !idYoutubeRotativo || ehVideoDiretoRotativo || previa) return;
    const t = setTimeout(() => avancar(), TEMPO_TRAILER_MAX_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mostrandoTrailer, heroRotativo?.id, previa?.id]);

  // Prévia (capa focada)
  const idYoutubePrevia = extrairIdYoutube(previa?.trailer);
  const ehVideoDiretoPrevia = !!previa?.trailer && !idYoutubePrevia;

  useEffect(() => {
    setMostrandoTrailerPrevia(false);
    setTrailerPrevia(null);
    if (!previa || !podeVideo) return; // sem vídeo (economia/TV fraca): só a imagem, sem carregar o YouTube
    const t = setTimeout(async () => {
      setMostrandoTrailerPrevia(true);
      if (!ehVideoDiretoPrevia && !idYoutubePrevia && previa.tmdbId && previa.tipo) {
        try {
          const res = await fetch(`/api/trailer?tmdbId=${previa.tmdbId}&tipo=${previa.tipo}`);
          const data = await res.json();
          if (data.key) setTrailerPrevia(data.key);
        } catch {
          // sem trailer — continua mostrando a imagem
        }
      }
    }, TEMPO_PREVIA_ATE_TRAILER_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previa?.id, podeVideo]);

  // Visão atual (prévia tem prioridade sobre a rotação)
  const emPrevia = !!previa;
  const idYoutube = emPrevia ? idYoutubePrevia || trailerPrevia : mostrandoTrailer ? idYoutubeRotativo : null;
  const videoDireto = emPrevia
    ? mostrandoTrailerPrevia && ehVideoDiretoPrevia
      ? previa!.trailer
      : null
    : mostrandoTrailer && ehVideoDiretoRotativo
      ? heroRotativo!.trailer
      : null;
  const youtubeVisivel = emPrevia ? mostrandoTrailerPrevia && !!idYoutube : !!idYoutube;
  const trailerTocando = !!videoDireto || youtubeVisivel;

  const chaveAtual = emPrevia ? `p-${previa!.id}` : `r-${heroRotativo?.id}`;
  const titulo = emPrevia ? previa!.titulo : heroRotativo?.titulo;
  const categoria = emPrevia ? previa!.categoria : heroRotativo?.category || heroRotativo?.genre;
  const descricao = emPrevia ? previa!.descricao : heroRotativo?.description;
  const classificacao = emPrevia ? previa!.classificacao : heroRotativo?.classificacao;
  const duracao = emPrevia ? previa!.duracao : heroRotativo?.duration;
  const bandeira = emPrevia ? null : heroRotativo?.bandeira;
  const ano = emPrevia ? previa!.ano : heroRotativo?.year;
  const nota = emPrevia ? null : (heroRotativo?.rating as number | null | undefined);
  const destino = emPrevia ? String(previa!.id) : heroRotativo ? `/filmes/${heroRotativo.id}` : '';
  const fundo = emPrevia
    ? previa!.fundo || previa!.imagem
    : heroRotativo?.backdrop || heroRotativo?.banner || heroRotativo?.poster;
  const retrato = emPrevia
    ? previa!.imagem
    : heroRotativo?.poster || heroRotativo?.banner || heroRotativo?.backdrop;

  // Imagens com reserva: se a primeira falhar (link quebrado) tenta a próxima;
  // se não houver nenhuma, mostra um fundo azul com o título — nunca fica vazio.
  const [falhas, setFalhas] = useState<Record<string, boolean>>({});
  const primeiraBoa = (...urls: (string | null | undefined)[]) => urls.find((u) => u && !falhas[u]) || null;
  const imgRetrato = primeiraBoa(retrato, fundo);
  const imgFundo = primeiraBoa(fundo, retrato);
  const semImagem = !imgRetrato && !imgFundo;
  const marcarFalha = (u: string) => setFalhas((f) => ({ ...f, [u]: true }));

  // Fundo ambiente da página: a cor da capa em destaque "vaza" suavemente para o fundo (não na TV).
  useEffect(() => {
    const raiz = document.documentElement;
    if (raiz.hasAttribute('data-tv') || !imgFundo) return;
    let vivo = true;
    corDominante(imgFundo).then((cor) => { if (vivo && cor) raiz.style.setProperty('--ambiente', cor); });
    return () => { vivo = false; };
  }, [imgFundo]);

  // Aplica mudo/som no vídeo direto e no iframe do YouTube.
  const enviarComandoYoutube = (func: 'mute' | 'unMute') => {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func, args: [] }),
      '*'
    );
  };
  const somEfetivo = somLigado && !silenciadoAuto;
  useEffect(() => {
    const v = videoRef.current;
    if (v) {
      v.muted = !somEfetivo;
      if (somEfetivo) {
        v.play().catch(() => {
          v.muted = true;
          v.play().catch(() => {});
        });
      }
    }
    if (youtubeVisivel) {
      const cmd = somEfetivo ? 'unMute' : 'mute';
      enviarComandoYoutube(cmd);
      const t1 = setTimeout(() => enviarComandoYoutube(cmd), 300);
      const t2 = setTimeout(() => enviarComandoYoutube(cmd), 1200);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
  }, [somEfetivo, youtubeVisivel, videoDireto, idYoutube]);

  if (!emPrevia && !heroRotativo) return null;

  return (
    <div ref={rootRef} className="relative w-full h-[68vh] md:h-full overflow-hidden bg-accent-soft desk:-ml-[var(--sb-w)] desk:w-[calc(100%+var(--sb-w))] [--hh:68vh] md:[--hh:var(--hero-h)]">
      {videoDireto ? (
        <video
          ref={videoRef}
          key={`video-${chaveAtual}`}
          src={videoDireto}
          autoPlay
          muted
          playsInline
          onEnded={emPrevia ? undefined : avancar}
          onLoadedData={(e) => {
            const v = e.currentTarget;
            v.muted = !somEfetivo;
            v.play().catch(() => {
              v.muted = true;
              v.play().catch(() => {});
            });
          }}
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : youtubeVisivel && idYoutube ? (
        <iframe
          ref={iframeRef}
          key={`yt-${chaveAtual}-${idYoutube}`}
          src={`https://www.youtube.com/embed/${idYoutube}?autoplay=1&mute=1&controls=0&loop=1&playlist=${idYoutube}&modestbranding=1&rel=0&playsinline=1&enablejsapi=1&origin=${typeof window !== 'undefined' ? window.location.origin : ''}`}
          onLoad={() => enviarComandoYoutube(somEfetivo ? 'unMute' : 'mute')}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 aspect-video pointer-events-none"
          style={{ border: 0, width: 'max(100%, calc(var(--hh) * 1.7778))' }}
          allow="autoplay; encrypted-media"
          title={titulo || 'Trailer'}
        />
      ) : (
        <>
          {semImagem && (
            <div className="absolute inset-0 bg-gradient-to-br from-[#1D4E7A] via-[#0b2540] to-black flex items-center justify-center px-8 text-center">
              <span className="font-heading font-bold text-2xl md:text-5xl text-white/25">{titulo}</span>
            </div>
          )}
          {imgRetrato && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={`poster-${chaveAtual}`}
              onError={() => marcarFalha(imgRetrato)}
              src={imgRetrato}
              alt={titulo || ''}
              className="kb absolute inset-0 w-full h-full object-cover md:hidden"
            />
          )}
          {imgFundo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={`capa-${chaveAtual}`}
              onError={() => marcarFalha(imgFundo)}
              src={imgFundo}
              alt={titulo || ''}
              className="kb absolute inset-0 w-full h-full object-cover hidden md:block"
            />
          )}
        </>
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-black/5 pointer-events-none" />
      {!trailerTocando && <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/30 to-transparent pointer-events-none hidden md:block" />}

      {trailerTocando && (
        <button
          type="button"
          onClick={() => setSomLigado((v) => !v)}
          aria-label={somLigado ? 'Desativar som' : 'Ativar som'}
          className="focusable absolute right-4 md:right-8 bottom-4 md:bottom-8 z-10 w-11 h-11 rounded-full border border-white/50 bg-black/55 backdrop-blur flex items-center justify-center text-white"
        >
          <IconeSom ligado={somEfetivo} />
        </button>
      )}

      {trailerTocando ? (
        // Com trailer: só título + categoria, pequenos, embaixo à esquerda.
        <div className="absolute left-4 md:left-[124px] bottom-4 md:bottom-8 right-20 pointer-events-none">
          <h1 className="font-heading font-bold text-[0.9375rem] md:text-[1.25rem] leading-tight drop-shadow-lg">
            {titulo}
          </h1>
          {categoria && <p className="text-[0.6875rem] md:text-[0.8125rem] text-white/75 mt-0.5">{categoria}</p>}
        </div>
      ) : (
        <div className="absolute left-5 md:left-[124px] bottom-6 md:bottom-10 right-5 md:right-1/3 pointer-events-none">
          <h1 className="font-titulo font-bold text-[1.75rem] md:text-[2.625rem] lg:text-[3rem] leading-tight mb-2 drop-shadow-lg">
            {titulo}
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.875rem] md:text-[1.0625rem] text-white/90 mb-2">
            {typeof nota === 'number' && nota > 0 && <span className="text-gold font-bold">★ {nota.toFixed(1).replace('.', ',')}</span>}
            {ano ? <span>{ano}</span> : null}
            {bandeira && <span>{bandeira}</span>}
            {classificacao && (
              <span className="border border-white/40 rounded px-1.5 py-0.5 text-[0.6875rem] md:text-[0.8125rem]">
                {classificacao}
              </span>
            )}
            {duracao && <span>{duracao}</span>}
            {categoria && <span className="text-white/70">{categoria}</span>}
          </div>
          {descricao && (
            <p className="text-[0.875rem] md:text-[1.0625rem] text-white/85 leading-snug line-clamp-2 max-w-xl">
              {descricao}
            </p>
          )}
          {destino && (
            <div className="hero-bt flex flex-wrap gap-2.5 mt-4 pointer-events-auto">
              <Link prefetch={false} href={destino.startsWith('/filmes/') ? `${destino}/assistir` : destino} className="focusable rounded-full px-6 py-2.5 text-[0.9375rem] font-semibold text-black bg-gradient-to-b from-[#F6E3A8] to-[#C9A24B] shadow-[0_6px_24px_rgba(232,201,122,0.25)] hover:-translate-y-0.5 transition">
                ▶ Assistir
              </Link>
              <Link prefetch={false} href={destino} className="focusable rounded-full px-6 py-2.5 text-[0.9375rem] font-semibold text-white bg-white/15 hover:bg-white/25 transition">
                Mais informações
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
