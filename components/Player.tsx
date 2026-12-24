'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { normalizarImagem, normalizarUrlVideo } from '@/lib/url';

export { normalizarUrlVideo } from '@/lib/url';

type SubItem = { label?: string; srclang?: string; lang?: string; src?: string; url?: string };
type AudioItem = { label?: string; language?: string; lang?: string; src?: string; url?: string };
type ProximoItem = { titulo: string; href: string };

export type PlayerProps = {
titulo?: string;
subtitulo?: string | null;
src?: string | null;
poster?: string | null;
subtitles?: SubItem[] | null;
audioTracks?: AudioItem[] | null;
contentId: string;
contentType?: 'movie' | 'episode';
userId?: string | null;
perfilId?: string | null;
startAt?: number;
nextEpisodeHref?: string | null;
proximoSrc?: string | null;
proximos?: ProximoItem[];
aberturaInicio?: number | null;
aberturaFim?: number | null;
exitHref?: string;
};

const VELOCIDADES = [0.75, 1, 1.25, 1.5, 2];

function isMobileDevice() {
if (typeof window === 'undefined') return false;
return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.matchMedia('(max-width: 900px)').matches;
}

function formatTempo(seg: number) {
if (!Number.isFinite(seg) || seg < 0) return '00:00';
const s = Math.floor(seg);
const h = Math.floor(s / 3600);
const m = Math.floor((s % 3600) / 60);
const r = s % 60;
if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function PlayerVideoJS(props: PlayerProps) {
const {
src,
poster,
subtitles,
audioTracks,
contentId,
contentType = 'movie',
perfilId = 'conta',
startAt = 0,
nextEpisodeHref = null,
proximoSrc = null,
proximos = [],
aberturaInicio = null,
aberturaFim = null,
exitHref = '/filmes',
} = props;

const router = useRouter();
const containerRef = useRef<HTMLDivElement | null>(null);
const videoRef = useRef<HTMLVideoElement | null>(null);
const hideTimerRef = useRef<number | null>(null);
const aplicouStartRef = useRef<boolean>(false);
const tentouFsAutoRef = useRef<boolean>(false);

const audioOpcoes = useMemo(
() =>
  (audioTracks || [])
    .map((a, i) => ({
      label: a.label || a.language || a.lang || `Áudio ${i + 1}`,
      url: normalizarUrlVideo(a.src || a.url),
    }))
    .filter((a) => Boolean(a.url)),
[audioTracks]
);

const legendaOpcoes = useMemo(
() =>
  (subtitles || [])
    .map((s, i) => ({
      label: s.label || s.srclang || s.lang || `Legenda ${i + 1}`,
      srclang: s.srclang || s.lang || 'pt',
      url: normalizarUrlVideo(s.src || s.url),
    }))
    .filter((s) => Boolean(s.url)),
[subtitles]
);

const [audioIdx, setAudioIdx] = useState<number>(-1);
const [legendaIdx, setLegendaIdx] = useState<number>(-1);
const [preencherTela, setPreencherTela] = useState<boolean>(false);
const [controlesNativos, setControlesNativos] = useState<boolean>(false);
const [semQuadro, setSemQuadro] = useState<boolean>(false);
const [posterAtivo, setPosterAtivo] = useState<boolean>(true);

const fonteAtiva = audioIdx >= 0 && audioOpcoes[audioIdx] ? audioOpcoes[audioIdx].url : src;
const videoSrc = useMemo(() => normalizarUrlVideo(fonteAtiva), [fonteAtiva]);
const posterSrc = useMemo(() => normalizarImagem(poster), [poster]);
const proxSrc = useMemo(() => normalizarUrlVideo(proximoSrc), [proximoSrc]);

const [montado, setMontado] = useState(false);
const [erroMsg, setErroMsg] = useState<string | null>(null);
const [tempo, setTempo] = useState(0);
const [duracao, setDuracao] = useState(0);
const [bufferPct, setBufferPct] = useState(0);
const [pausado, setPausado] = useState(true);
const [volume, setVolume] = useState(1);
const [mutado, setMutado] = useState(false);
const [velocidade, setVelocidade] = useState(1);
const [emPip, setEmPip] = useState(false);
const [emTelaCheia, setEmTelaCheia] = useState(false);
const [controlesVisiveis, setControlesVisiveis] = useState(true);
const [menuAberto, setMenuAberto] = useState<'fila' | 'midia' | 'velocidade' | null>(null);
  const [previewScrub, setPreviewScrub] = useState<{ pct: number; tempo: number; x: number } | null>(null);

const travarPaisagemMobile = useCallback(async () => {
if (!isMobileDevice()) return;
try {
  const ori = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
  if (ori && typeof ori.lock === 'function') {
    await ori.lock('landscape');
  }
} catch {}
}, []);

const destravarOrientacao = useCallback(() => {
try {
  const ori = screen.orientation as ScreenOrientation & { unlock?: () => void };
  if (ori && typeof ori.unlock === 'function') {
    ori.unlock();
  }
} catch {}
}, []);

const entrarTelaCheia = useCallback(async () => {
const el = containerRef.current;
const v = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
try {
  if (!document.fullscreenElement && el && typeof el.requestFullscreen === 'function') {
    await el.requestFullscreen();
  } else if (v && typeof v.webkitEnterFullscreen === 'function') {
    v.webkitEnterFullscreen();
  }
  await travarPaisagemMobile();
} catch {
  await travarPaisagemMobile();
}
}, [travarPaisagemMobile]);

const alternarTelaCheia = useCallback(async () => {
try {
  if (document.fullscreenElement) {
    await document.exitFullscreen();
    destravarOrientacao();
  } else {
    await entrarTelaCheia();
  }
} catch {}
}, [entrarTelaCheia, destravarOrientacao]);

const agendarOcultarControles = useCallback(() => {
if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
setControlesVisiveis(true);
if (!pausado && !menuAberto) {
  hideTimerRef.current = window.setTimeout(() => {
    setControlesVisiveis(false);
  }, 3000);
}
}, [pausado, menuAberto]);

useEffect(() => {
setMontado(true);
void entrarTelaCheia();
return () => {
  if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
  destravarOrientacao();
};
}, [entrarTelaCheia, destravarOrientacao]);

useEffect(() => {
agendarOcultarControles();
}, [pausado, menuAberto, agendarOcultarControles]);

useEffect(() => {
const v = videoRef.current;
if (!v || !videoSrc) return;
setErroMsg(null);
setSemQuadro(false);
setPosterAtivo(true);
aplicouStartRef.current = false;
v.src = videoSrc;
v.playbackRate = velocidade;
v.load();
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [videoSrc]);

useEffect(() => {
const v = videoRef.current;
if (!v) return;
const onEnter = () => setEmPip(true);
const onLeave = () => setEmPip(false);
v.addEventListener('enterpictureinpicture', onEnter);
v.addEventListener('leavepictureinpicture', onLeave);
return () => {
  v.removeEventListener('enterpictureinpicture', onEnter);
  v.removeEventListener('leavepictureinpicture', onLeave);
};
}, [videoSrc]);

useEffect(() => {
const v = videoRef.current;
if (!v) return;
const tracks = v.textTracks;
for (let i = 0; i < tracks.length; i += 1) {
  tracks[i].mode = i === legendaIdx ? 'showing' : 'hidden';
}
}, [legendaIdx, legendaOpcoes.length]);

useEffect(() => {
const onFs = () => {
  const ativo = Boolean(document.fullscreenElement);
  setEmTelaCheia(ativo);
  if (ativo) void travarPaisagemMobile();
  else destravarOrientacao();
};
document.addEventListener('fullscreenchange', onFs);
return () => document.removeEventListener('fullscreenchange', onFs);
}, [travarPaisagemMobile, destravarOrientacao]);

const alternarPlay = useCallback(() => {
const v = videoRef.current;
if (!v) return;
if (v.paused) {
  void v.play().catch(() => {});
} else {
  v.pause();
}
}, []);

const pularSegundos = useCallback((delta: number) => {
const v = videoRef.current;
if (!v) return;
const alvo = Math.max(0, Math.min(v.duration || Infinity, (v.currentTime || 0) + delta));
v.currentTime = alvo;
setTempo(alvo);
}, []);

const alternarPip = useCallback(async () => {
const v = videoRef.current as
  | (HTMLVideoElement & { requestPictureInPicture?: () => Promise<PictureInPictureWindow> })
  | null;
if (!v) return;
try {
  if (document.pictureInPictureElement) {
    await document.exitPictureInPicture();
    setEmPip(false);
  } else if (typeof v.requestPictureInPicture === 'function') {
    await v.requestPictureInPicture();
    setEmPip(true);
  }
} catch {
  setEmPip(Boolean(document.pictureInPictureElement));
}
}, []);

useEffect(() => {
const onKey = (e: KeyboardEvent) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  if (e.code === 'Space' || e.key === 'k' || e.key === 'K') {
    e.preventDefault();
    alternarPlay();
  } else if (e.key === 'ArrowRight' || e.key === 'l' || e.key === 'L') {
    e.preventDefault();
    pularSegundos(10);
  } else if (e.key === 'ArrowLeft' || e.key === 'j' || e.key === 'J') {
    e.preventDefault();
    pularSegundos(-10);
  } else if (e.key === 'f' || e.key === 'F') {
    e.preventDefault();
    void alternarTelaCheia();
  } else if (e.key === 'i' || e.key === 'I') {
    e.preventDefault();
    void alternarPip();
  } else if (e.key === 'm' || e.key === 'M') {
    e.preventDefault();
    const v = videoRef.current;
    if (v) {
      v.muted = !v.muted;
      setMutado(v.muted);
    }
  }
  agendarOcultarControles();
};
window.addEventListener('keydown', onKey);
return () => window.removeEventListener('keydown', onKey);
}, [alternarPlay, pularSegundos, alternarTelaCheia, alternarPip, agendarOcultarControles]);

function salvarProgressoLocal(atual: number, total: number) {
if (!Number.isFinite(atual) || atual < 5) return;
try {
  const chave = `cinemaemcasa:progress:${contentType}:${perfilId}:${contentId}`;
  localStorage.setItem(
    chave,
    JSON.stringify({
      watched_time: Math.floor(atual),
      duration: Number.isFinite(total) && total > 0 ? Math.floor(total) : 0,
      updated_at: Date.now(),
    })
  );
} catch {}
}

function atualizarBuffer() {
const v = videoRef.current;
if (!v || !v.duration || v.buffered.length === 0) return;
const fim = v.buffered.end(v.buffered.length - 1);
setBufferPct(Math.min(100, Math.max(0, (fim / v.duration) * 100)));
}

function handleLoadedMetadata() {
const v = videoRef.current;
if (!v) return;
setDuracao(v.duration || 0);
if (!aplicouStartRef.current && startAt > 0 && Number.isFinite(v.duration) && startAt < v.duration - 10) {
  aplicouStartRef.current = true;
  v.currentTime = startAt;
}
void v.play().catch(() => {});
}

function handleTimeUpdate() {
const v = videoRef.current;
if (!v) return;
setTempo(v.currentTime || 0);
if (v.duration) setDuracao(v.duration);
setSemQuadro(v.readyState >= 2 && v.videoWidth === 0);
atualizarBuffer();
salvarProgressoLocal(v.currentTime || 0, v.duration || 0);
}

function handleError() {
const v = videoRef.current;
const code = v?.error?.code;
const mapa: Record<number, string> = {
  1: 'Reprodução interrompida.',
  2: 'Falha de rede ao carregar o vídeo.',
  3: 'Falha ao decodificar o vídeo.',
  4: 'Formato ou codec não suportado pelo navegador.',
};
setErroMsg(code ? mapa[code] || `Erro #${code}` : 'Não foi possível carregar o vídeo.');
}

const podePularAbertura =
aberturaInicio !== null &&
aberturaFim !== null &&
aberturaFim > aberturaInicio &&
tempo >= aberturaInicio &&
tempo <= aberturaFim;

const progressoPct = duracao > 0 ? Math.min(100, Math.max(0, (tempo / duracao) * 100)) : 0;

if (!videoSrc) {
return (
  <div className="fixed inset-0 w-full h-dvh bg-black text-white flex flex-col items-center justify-center gap-4 p-6 z-50">
    <p className="text-base font-medium">Sem fonte de vídeo disponível.</p>
    <button
      type="button"
      onClick={() => {
        destravarOrientacao();
        router.push(exitHref);
      }}
      className="px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-sm font-medium"
    >
      Voltar
    </button>
  </div>
);
}

return (
<div
  ref={containerRef}
  dir="ltr"
  onMouseMove={agendarOcultarControles}
  onClick={() => {
    agendarOcultarControles();
    if (!tentouFsAutoRef.current && !document.fullscreenElement) {
      tentouFsAutoRef.current = true;
      void entrarTelaCheia();
    }
  }}
  className="fixed inset-0 w-full h-dvh bg-black text-white overflow-hidden select-none z-50"
>
  <div
    className={`absolute top-0 inset-x-0 z-30 flex items-center justify-between gap-3 px-4 sm:px-7 py-5 bg-gradient-to-b from-black/85 via-black/40 to-transparent transition-opacity duration-300 ${
      controlesVisiveis || menuAberto ? 'opacity-100' : 'opacity-0 pointer-events-none'
    }`}
  >
    <button
      type="button"
      aria-label="Voltar"
      onClick={(e) => {
        e.stopPropagation();
        destravarOrientacao();
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
        router.push(exitHref);
      }}
      className="h-10 w-10 rounded-full bg-black/60 hover:bg-white/20 border border-white/15 flex items-center justify-center transition shrink-0"
    >
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>

    <div className="flex items-center gap-2.5 shrink-0">
      {proximos.length > 0 && (
        <button
          type="button"
          aria-label="Episódios"
          onClick={(e) => {
            e.stopPropagation();
            setMenuAberto((m) => (m === 'fila' ? null : 'fila'));
          }}
          className="h-10 px-3.5 rounded-full bg-black/60 hover:bg-white/20 border border-white/15 flex items-center gap-2 text-xs font-medium whitespace-nowrap shrink-0 transition"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 6h16M4 12h16M4 18h10" strokeLinecap="round" />
          </svg>
          <span>{proximos.length}</span>
        </button>
      )}

      {nextEpisodeHref && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            router.push(nextEpisodeHref);
          }}
          className="h-10 px-4 rounded-full bg-[#e50914] hover:bg-[#f6121d] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-lg transition"
        >
          <span>Próximo</span>
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
            <path d="M6 5l11 7-11 7V5zm12 0h2v14h-2V5z" />
          </svg>
        </button>
      )}
    </div>
  </div>

  {menuAberto === 'fila' && proximos.length > 0 && (
    <div
      onClick={(e) => e.stopPropagation()}
      className="absolute top-20 right-4 sm:right-7 z-40 w-72 max-h-80 overflow-y-auto rounded-xl bg-zinc-950/95 border border-white/15 p-2 space-y-1 shadow-2xl"
    >
      {proximos.map((item, idx) => (
        <button
          key={`${item.href}-${idx}`}
          type="button"
          onClick={() => {
            setMenuAberto(null);
            router.push(item.href);
          }}
          className="w-full text-left text-sm px-3 py-2.5 rounded-lg hover:bg-white/10 truncate transition"
        >
          {idx + 1}. {item.titulo}
        </button>
      ))}
    </div>
  )}

  {menuAberto === 'midia' && (
    <div
      onClick={(e) => e.stopPropagation()}
      className="absolute bottom-24 right-4 sm:right-7 z-40 w-72 max-h-96 overflow-y-auto rounded-xl bg-zinc-950/95 border border-white/15 p-3 space-y-3 shadow-2xl"
    >
      <div className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 px-2">Áudio</p>
        <button
          type="button"
          onClick={() => {
            setAudioIdx(-1);
            setMenuAberto(null);
          }}
          className={`w-full text-left text-sm px-3 py-2 rounded-lg transition ${
            audioIdx === -1 ? 'bg-[#e50914] text-white font-medium' : 'hover:bg-white/10'
          }`}
        >
          Padrão do vídeo
        </button>
        {audioOpcoes.map((aud, idx) => (
          <button
            key={`${aud.url}-${idx}`}
            type="button"
            onClick={() => {
              setAudioIdx(idx);
              setMenuAberto(null);
            }}
            className={`w-full text-left text-sm px-3 py-2 rounded-lg transition ${
              audioIdx === idx ? 'bg-[#e50914] text-white font-medium' : 'hover:bg-white/10'
            }`}
          >
            {aud.label}
          </button>
        ))}
      </div>

      <div className="border-t border-white/10 pt-2 space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 px-2">Legendas</p>
        <button
          type="button"
          onClick={() => {
            setLegendaIdx(-1);
            setMenuAberto(null);
          }}
          className={`w-full text-left text-sm px-3 py-2 rounded-lg transition ${
            legendaIdx === -1 ? 'bg-[#e50914] text-white font-medium' : 'hover:bg-white/10'
          }`}
        >
          Desativada
        </button>
        {legendaOpcoes.length > 0 ? (
          legendaOpcoes.map((leg, idx) => (
            <button
              key={`${leg.url}-${idx}`}
              type="button"
              onClick={() => {
                setLegendaIdx(idx);
                setMenuAberto(null);
              }}
              className={`w-full text-left text-sm px-3 py-2 rounded-lg transition ${
                legendaIdx === idx ? 'bg-[#e50914] text-white font-medium' : 'hover:bg-white/10'
              }`}
            >
              {leg.label}
            </button>
          ))
        ) : (
          <p className="text-xs text-zinc-500 px-3 py-1.5">Nenhuma faixa externa cadastrada.</p>
        )}
      </div>
    </div>
  )}

  {menuAberto === 'velocidade' && (
    <div
      onClick={(e) => e.stopPropagation()}
      className="absolute bottom-24 right-20 sm:right-36 z-40 w-36 rounded-xl bg-zinc-950/95 border border-white/15 p-1.5 space-y-1 shadow-2xl"
    >
      {VELOCIDADES.map((vel) => (
        <button
          key={vel}
          type="button"
          onClick={() => {
            setVelocidade(vel);
            if (videoRef.current) videoRef.current.playbackRate = vel;
            setMenuAberto(null);
          }}
          className={`w-full text-left text-sm px-3 py-1.5 rounded-lg transition ${
            velocidade === vel ? 'bg-[#e50914] text-white font-medium' : 'hover:bg-white/10'
          }`}
        >
          {vel === 1 ? '1x Normal' : `${vel}x`}
        </button>
      ))}
    </div>
  )}

  {podePularAbertura && (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (videoRef.current && aberturaFim !== null) {
          videoRef.current.currentTime = aberturaFim;
        }
      }}
      className="absolute bottom-24 right-4 sm:right-7 z-30 px-5 py-2.5 rounded bg-white text-black font-bold text-sm shadow-2xl hover:bg-zinc-200 transition"
    >
      Pular abertura
    </button>
  )}

  {semQuadro && (
    <div className="pointer-events-auto absolute top-20 left-1/2 -translate-x-1/2 z-40 bg-zinc-950/95 border border-red-500/50 text-white px-4 py-3 rounded-xl text-xs flex flex-wrap items-center gap-3 shadow-2xl">
      <span>Sem quadro de vídeo (0px) — codec incompatível ou bloqueio de extensão.</span>
      <button
        type="button"
        onClick={() => setControlesNativos((c) => !c)}
        className="px-3 py-1 rounded bg-white/15 hover:bg-white/25"
      >
        {controlesNativos ? 'Ocultar nativo' : 'Controles nativos'}
      </button>
      <a
        href={videoSrc}
        target="_blank"
        rel="noreferrer"
        className="px-3 py-1 rounded bg-[#e50914] text-white font-medium"
      >
        Abrir mídia
      </a>
    </div>
  )}

  {erroMsg ? (
    <div className="absolute inset-0 w-full h-full flex flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-base font-semibold text-red-400">{erroMsg}</p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => {
            setErroMsg(null);
            const v = videoRef.current;
            if (v) {
              v.load();
              void v.play().catch(() => {});
            }
          }}
          className="px-4 py-2 rounded-full bg-[#e50914] hover:bg-[#f6121d] text-sm font-medium"
        >
          Tentar novamente
        </button>
        <button
          type="button"
          onClick={() => router.push(exitHref)}
          className="px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-sm"
        >
          Sair
        </button>
      </div>
    </div>
  ) : (
    <video
      ref={videoRef}
      poster={posterAtivo ? posterSrc : undefined}
      controls={controlesNativos}
      playsInline
      preload="metadata"
      className={`absolute inset-0 z-0 w-full h-full bg-black ${
        preencherTela ? 'object-cover' : 'object-contain'
      }`}
      onDoubleClick={() => void alternarTelaCheia()}
      onLoadedMetadata={handleLoadedMetadata}
      onProgress={atualizarBuffer}
      onTimeUpdate={handleTimeUpdate}
      onPlaying={() => {
        setPausado(false);
        setPosterAtivo(false);
      }}
      onPlay={() => setPausado(false)}
      onPause={() => setPausado(true)}
      onEnded={() => {
        if (nextEpisodeHref) router.push(nextEpisodeHref);
      }}
      onError={handleError}
    >
      {legendaOpcoes.map((s, i) => (
        <track
          key={`${s.url}-${i}`}
          kind="subtitles"
          src={s.url}
          srcLang={s.srclang}
          label={s.label}
        />
      ))}
    </video>
  )}

  <div
    onClick={(e) => e.stopPropagation()}
    className={`absolute bottom-0 inset-x-0 z-30 px-4 sm:px-7 pb-5 pt-14 bg-gradient-to-t from-black/95 via-black/65 to-transparent transition-opacity duration-300 ${
      controlesVisiveis || menuAberto ? 'opacity-100' : 'opacity-0 pointer-events-none'
    }`}
  >
    <div role="slider" aria-label="Progresso" aria-valuemin={0} aria-valuemax={Math.floor(duracao) || 0} aria-valuenow={Math.floor(tempo)} tabIndex={0} onMouseMove={(e) => { if (!duracao) return; const r = e.currentTarget.getBoundingClientRect(); const ratio = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); setPreviewScrub({ pct: ratio * 100, tempo: ratio * duracao, x: Math.min(r.width - 88, Math.max(88, e.clientX - r.left)) }); }} onMouseLeave={() => setPreviewScrub(null)} onTouchMove={(e) => { if (!duracao || !e.touches[0]) return; const r = e.currentTarget.getBoundingClientRect(); const ratio = Math.min(1, Math.max(0, (e.touches[0].clientX - r.left) / r.width)); setPreviewScrub({ pct: ratio * 100, tempo: ratio * duracao, x: Math.min(r.width - 88, Math.max(88, e.touches[0].clientX - r.left)) }); }} onTouchEnd={() => setPreviewScrub(null)} {
        const v = videoRef.current;
        if (!v || !duracao) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
        v.currentTime = ratio * duracao;
        setTempo(v.currentTime);
      }}
      className="relative w-full h-1.5 hover:h-2.5 rounded-full bg-white/25 cursor-pointer mb-4 transition-all group"
    >
      <div className="absolute inset-y-0 left-0 rounded-full bg-white/35" style={{ width: `${bufferPct}%` }} />
      <div className="relative h-full rounded-full bg-[#e50914]" style={{ width: `${progressoPct}%` }}>
        <span className="hidden group-hover:block absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#e50914] ring-2 ring-white shadow" />
      </div>
    </div>

    <div className="flex items-center justify-between gap-2 sm:gap-3 w-full min-w-0 overflow-x-auto">
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <button
          type="button"
          aria-label={pausado ? 'Reproduzir' : 'Pausar'}
          onClick={alternarPlay}
          className="h-10 w-10 rounded-full hover:bg-white/15 flex items-center justify-center transition"
        >
          {pausado ? (
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5.5v13l11-6.5-11-6.5z" />
            </svg>
          ) : (
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
              <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
            </svg>
          )}
        </button>

        <button
          type="button"
          aria-label="Voltar 10 segundos"
          onClick={() => pularSegundos(-10)}
          className="h-10 px-2.5 rounded-full hover:bg-white/15 flex items-center gap-1 text-xs font-medium transition"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M3 4v4h4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>10</span>
        </button>

        <button
          type="button"
          aria-label="Avançar 10 segundos"
          onClick={() => pularSegundos(10)}
          className="h-10 px-2.5 rounded-full hover:bg-white/15 flex items-center gap-1 text-xs font-medium transition"
        >
          <span>10</span>
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path d="M21 12a9 9 0 1 1-3-6.7L21 8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M21 4v4h-4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label={mutado ? 'Ativar som' : 'Silenciar'}
            onClick={() => {
              const v = videoRef.current;
              if (!v) return;
              v.muted = !v.muted;
              setMutado(v.muted);
            }}
            className="h-10 w-10 rounded-full hover:bg-white/15 flex items-center justify-center transition"
          >
            {mutado || volume === 0 ? (
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M23 9l-6 6M17 9l6 6" strokeLinecap="round" />
              </svg>
            ) : (
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" strokeLinecap="round" />
              </svg>
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={mutado ? 0 : volume}
            onChange={(e) => {
              const val = Number(e.target.value);
              setVolume(val);
              setMutado(val === 0);
              if (videoRef.current) {
                videoRef.current.volume = val;
                videoRef.current.muted = val === 0;
              }
            }}
            aria-label="Volume"
            className="hidden md:block w-24 accent-[#e50914] cursor-pointer"
          />
        </div>

        <span className="text-xs text-white/85 tabular-nums ml-1">
          {formatTempo(tempo)} / {formatTempo(duracao)}
        </span>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setMenuAberto((m) => (m === 'velocidade' ? null : 'velocidade'))}
          className="h-10 px-3 rounded-full hover:bg-white/15 text-xs font-semibold tabular-nums transition"
        >
          {velocidade}x
        </button>

        <button
          type="button"
          aria-label="Áudio e legendas"
          onClick={() => setMenuAberto((m) => (m === 'midia' ? null : 'midia'))}
          className={`h-10 px-3 rounded-full flex items-center gap-1.5 text-xs font-semibold transition ${
            menuAberto === 'midia' || legendaIdx >= 0 || audioIdx >= 0
              ? 'bg-white text-black'
              : 'hover:bg-white/15'
          }`}
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="M7 13h4M13 13h4M7 17h10" strokeLinecap="round" />
          </svg>
          <span>Áudio / CC</span>
        </button>

        <button
          type="button"
          aria-label={preencherTela ? 'Ajustar proporção' : 'Preencher tela'}
          onClick={() => setPreencherTela((p) => !p)}
          className={`h-10 px-3 rounded-full text-xs font-medium transition ${
            preencherTela ? 'bg-white/20 text-white' : 'hover:bg-white/15 text-white/80'
          }`}
        >
          {preencherTela ? 'Preencher' : 'Ajustar'}
        </button>

        <button
          type="button"
          aria-label="Tela flutuante"
          onClick={() => void alternarPip()}
          className={`h-10 w-10 rounded-full flex items-center justify-center transition ${
            emPip ? 'bg-[#e50914] text-white' : 'hover:bg-white/15'
          }`}
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <rect x="12" y="11" width="7" height="6" rx="1" fill="currentColor" />
          </svg>
        </button>

        <button
          type="button"
          aria-label={emTelaCheia ? 'Sair da tela cheia' : 'Tela cheia'}
          onClick={() => void alternarTelaCheia()}
          className="h-10 w-10 rounded-full hover:bg-white/15 flex items-center justify-center transition"
        >
          {emTelaCheia ? (
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>
      </div>
    </div>
  </div>

  {montado && proxSrc && <link rel="prefetch" as="video" href={proxSrc} />}
</div>
);
}

export { PlayerVideoJS as Player };
