'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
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

function getSupabaseBrowser() {
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) return null;
return createClient(url, key);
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
userId = null,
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
const ultimoSaveRef = useRef<number>(0);
const aplicouStartRef = useRef<boolean>(false);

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
const [menuAberto, setMenuAberto] = useState<'fila' | 'legenda' | 'velocidade' | null>(null);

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
return () => {
  if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
};
}, []);

useEffect(() => {
agendarOcultarControles();
}, [pausado, menuAberto, agendarOcultarControles]);

useEffect(() => {
const v = videoRef.current;
if (!v || !videoSrc) return;
setErroMsg(null);
aplicouStartRef.current = false;
v.src = videoSrc;
v.playbackRate = velocidade;
v.load();
}, [videoSrc, velocidade]);

useEffect(() => {
const v = videoRef.current;
if (!v) return;
const tracks = v.textTracks;
for (let i = 0; i < tracks.length; i += 1) {
  tracks[i].mode = i === legendaIdx ? 'showing' : 'hidden';
}
}, [legendaIdx, legendaOpcoes.length]);

useEffect(() => {
const onFs = () => setEmTelaCheia(Boolean(document.fullscreenElement));
document.addEventListener('fullscreenchange', onFs);
return () => document.removeEventListener('fullscreenchange', onFs);
}, []);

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

const alternarTelaCheia = useCallback(async () => {
const el = containerRef.current;
if (!el) return;
try {
  if (document.fullscreenElement) {
    await document.exitFullscreen();
  } else {
    await el.requestFullscreen();
  }
} catch {
  // ignora restrição do navegador
}
}, []);

const alternarPip = useCallback(async () => {
const v = videoRef.current as (HTMLVideoElement & { requestPictureInPicture?: () => Promise<PictureInPictureWindow> }) | null;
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

async function salvarProgresso(atual: number, total: number) {
if (!userId || !Number.isFinite(atual) || atual < 5) return;
const agora = Date.now();
if (agora - ultimoSaveRef.current < 15_000) return;
ultimoSaveRef.current = agora;

const sb = getSupabaseBrowser();
if (!sb) return;

try {
  await sb.from('user_progress').upsert(
    {
      user_id: userId,
      perfil_id: perfilId || 'conta',
      content_id: String(contentId),
      content_type: contentType,
      watched_time: Math.floor(atual),
      duration: Number.isFinite(total) && total > 0 ? Math.floor(total) : 0,
      last_watched: new Date().toISOString(),
    },
    { onConflict: 'user_id,perfil_id,content_id' }
  );
} catch {
  // ignora falha transitória
}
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
atualizarBuffer();
void salvarProgresso(v.currentTime || 0, v.duration || 0);
}

function handleError() {
const v = videoRef.current;
const code = v?.error?.code;
const mapa: Record<number, string> = {
  1: 'Reprodução interrompida (MEDIA_ERR_ABORTED).',
  2: 'Falha de rede ao carregar o vídeo (MEDIA_ERR_NETWORK).',
  3: 'Falha ao decodificar o vídeo (MEDIA_ERR_DECODE).',
  4: 'Formato ou codec não suportado pelo navegador (MEDIA_ERR_SRC_NOT_SUPPORTED).',
};
setErroMsg(code ? mapa[code] || `Erro de mídia #${code}` : 'Não foi possível carregar o vídeo.');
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
  <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center gap-4 p-6">
    <p className="text-base font-medium">Sem fonte de vídeo disponível.</p>
    <button onClick={() => router.push(exitHref)} className="px-4 py-2 rounded bg-zinc-800 hover:bg-zinc-700">
      Voltar
    </button>
  </div>
);
}

return (
<div
  ref={containerRef}
  onMouseMove={agendarOcultarControles}
  onClick={agendarOcultarControles}
  className="relative w-screen h-screen bg-black text-white overflow-hidden select-none"
>
  {/* Topo: apenas Sair à esquerda e ações à direita com margem segura para não cortar */}
  <div
    className={`absolute top-0 inset-x-0 z-30 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-4 bg-gradient-to-b from-black/85 to-transparent transition-opacity duration-300 ${
      controlesVisiveis || menuAberto ? 'opacity-100' : 'opacity-0 pointer-events-none'
    }`}
  >
    <button
      type="button"
      onClick={() => router.push(exitHref)}
      className="px-3.5 py-1.5 rounded-md bg-white/15 hover:bg-white/25 backdrop-blur text-sm font-medium shrink-0"
    >
      ← Sair
    </button>

    <div className="flex flex-wrap items-center justify-end gap-2 max-w-full">
      {audioOpcoes.length > 0 && (
        <button
          type="button"
          onClick={() => setAudioIdx((i) => (i + 1 >= audioOpcoes.length ? -1 : i + 1))}
          className="px-3 py-1.5 rounded-md bg-white/15 hover:bg-white/25 backdrop-blur text-xs sm:text-sm whitespace-nowrap shrink-0"
        >
          Áudio: {audioIdx >= 0 ? audioOpcoes[audioIdx].label : 'Padrão'}
        </button>
      )}

      {proximos.length > 0 && (
        <button
          type="button"
          onClick={() => setMenuAberto((m) => (m === 'fila' ? null : 'fila'))}
          className="px-3 py-1.5 rounded-md bg-white/15 hover:bg-white/25 backdrop-blur text-xs sm:text-sm whitespace-nowrap shrink-0"
        >
          Fila ({proximos.length})
        </button>
      )}

      {nextEpisodeHref && (
        <button
          type="button"
          onClick={() => router.push(nextEpisodeHref)}
          className="px-3.5 py-1.5 rounded-md bg-red-600 hover:bg-red-500 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 shadow"
        >
          Próximo →
        </button>
      )}
    </div>
  </div>

  {/* Gaveta de fila */}
  {menuAberto === 'fila' && proximos.length > 0 && (
    <div className="absolute top-16 right-4 sm:right-6 z-40 w-72 max-h-80 overflow-y-auto rounded-lg bg-zinc-950/95 border border-white/15 p-3 space-y-1.5 shadow-2xl">
      {proximos.map((item, idx) => (
        <button
          key={`${item.href}-${idx}`}
          type="button"
          onClick={() => {
            setMenuAberto(null);
            router.push(item.href);
          }}
          className="w-full text-left text-sm px-2.5 py-2 rounded hover:bg-white/10 truncate"
        >
          {idx + 1}. {item.titulo}
        </button>
      ))}
    </div>
  )}

  {/* Gaveta de legendas */}
  {menuAberto === 'legenda' && (
    <div className="absolute bottom-24 right-4 sm:right-6 z-40 w-56 rounded-lg bg-zinc-950/95 border border-white/15 p-2 space-y-1 shadow-2xl">
      <button
        type="button"
        onClick={() => {
          setLegendaIdx(-1);
          setMenuAberto(null);
        }}
        className={`w-full text-left text-sm px-3 py-1.5 rounded ${legendaIdx === -1 ? 'bg-red-600 text-white' : 'hover:bg-white/10'}`}
      >
        Desativada
      </button>
      {legendaOpcoes.map((leg, idx) => (
        <button
          key={`${leg.url}-${idx}`}
          type="button"
          onClick={() => {
            setLegendaIdx(idx);
            setMenuAberto(null);
          }}
          className={`w-full text-left text-sm px-3 py-1.5 rounded ${legendaIdx === idx ? 'bg-red-600 text-white' : 'hover:bg-white/10'}`}
        >
          {leg.label}
        </button>
      ))}
    </div>
  )}

  {/* Gaveta de velocidade */}
  {menuAberto === 'velocidade' && (
    <div className="absolute bottom-24 right-20 sm:right-24 z-40 w-36 rounded-lg bg-zinc-950/95 border border-white/15 p-1.5 space-y-1 shadow-2xl">
      {VELOCIDADES.map((vel) => (
        <button
          key={vel}
          type="button"
          onClick={() => {
            setVelocidade(vel);
            if (videoRef.current) videoRef.current.playbackRate = vel;
            setMenuAberto(null);
          }}
          className={`w-full text-left text-sm px-3 py-1.5 rounded ${velocidade === vel ? 'bg-red-600 text-white' : 'hover:bg-white/10'}`}
        >
          {vel === 1 ? 'Normal (1x)' : `${vel}x`}
        </button>
      ))}
    </div>
  )}

  {/* Botão Pular abertura (estilo Netflix) */}
  {podePularAbertura && (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (videoRef.current && aberturaFim !== null) {
          videoRef.current.currentTime = aberturaFim;
        }
      }}
      className="absolute bottom-24 right-4 sm:right-6 z-30 px-4 py-2 rounded-md bg-white text-black font-semibold text-sm shadow-xl hover:bg-zinc-200"
    >
      Pular abertura →
    </button>
  )}

  {/* Área de vídeo */}
  {erroMsg ? (
    <div className="w-full h-full flex flex-col items-center justify-center gap-4 p-6 text-center">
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
          className="px-4 py-2 rounded bg-red-600 hover:bg-red-500 text-sm font-medium"
        >
          Tentar novamente
        </button>
        <button
          type="button"
          onClick={() => router.push(exitHref)}
          className="px-4 py-2 rounded bg-zinc-800 hover:bg-zinc-700 text-sm"
        >
          Sair
        </button>
      </div>
    </div>
  ) : (
    <video
      ref={videoRef}
      poster={posterSrc}
      playsInline
      preload="metadata"
      className="w-full h-full object-contain bg-black"
      onDoubleClick={() => void alternarTelaCheia()}
      onLoadedMetadata={handleLoadedMetadata}
      onProgress={atualizarBuffer}
      onTimeUpdate={handleTimeUpdate}
      onPlay={() => setPausado(false)}
      onPause={() => {
        setPausado(true);
        const v = videoRef.current;
        if (v) void salvarProgresso(v.currentTime || 0, v.duration || 0);
      }}
      onLeavePictureInPicture={() => setEmPip(false)}
      onEnterPictureInPicture={() => setEmPip(true)}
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

  {/* Barra inferior customizada (estilo Netflix + YouTube) */}
  <div
    onClick={(e) => e.stopPropagation()}
    className={`absolute bottom-0 inset-x-0 z-30 px-4 sm:px-6 pb-4 pt-10 bg-gradient-to-t from-black/90 via-black/60 to-transparent transition-opacity duration-300 ${
      controlesVisiveis || menuAberto ? 'opacity-100' : 'opacity-0 pointer-events-none'
    }`}
  >
    <div className="relative w-full h-2 rounded-full bg-white/25 cursor-pointer mb-3 group"
      onClick={(e) => {
        const v = videoRef.current;
        if (!v || !duracao) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
        v.currentTime = ratio * duracao;
        setTempo(v.currentTime);
      }}
    >
      <div
        className="absolute inset-y-0 left-0 rounded-full bg-white/35"
        style={{ width: `${bufferPct}%` }}
      />
      <div
        className="absolute inset-y-0 left-0 rounded-full bg-red-600"
        style={{ width: `${progressoPct}%` }}
      />
    </div>

    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={alternarPlay}
          className="px-3 py-1.5 rounded bg-white/15 hover:bg-white/25 text-xs sm:text-sm font-semibold"
        >
          {pausado ? '▶ Play' : '❚❚ Pause'}
        </button>
        <button
          type="button"
          onClick={() => pularSegundos(-10)}
          className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs sm:text-sm"
        >
          -10s
        </button>
        <button
          type="button"
          onClick={() => pularSegundos(10)}
          className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs sm:text-sm"
        >
          +10s
        </button>

        <button
          type="button"
          onClick={() => {
            const v = videoRef.current;
            if (!v) return;
            v.muted = !v.muted;
            setMutado(v.muted);
          }}
          className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs sm:text-sm"
        >
          {mutado || volume === 0 ? '🔇' : '🔊'}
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
          className="hidden sm:block w-20 accent-red-600 cursor-pointer"
        />

        <span className="text-xs text-white/80 tabular-nums">
          {formatTempo(tempo)} / {formatTempo(duracao)}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setMenuAberto((m) => (m === 'velocidade' ? null : 'velocidade'))}
          className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs sm:text-sm"
        >
          {velocidade}x
        </button>

        {legendaOpcoes.length > 0 && (
          <button
            type="button"
            onClick={() => setMenuAberto((m) => (m === 'legenda' ? null : 'legenda'))}
            className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs sm:text-sm"
          >
            CC
          </button>
        )}

        <button
          type="button"
          onClick={() => void alternarPip()}
          className={`px-2.5 py-1.5 rounded text-xs sm:text-sm ${
            emPip ? 'bg-red-600 text-white' : 'bg-white/10 hover:bg-white/20'
          }`}
          title="Tela flutuante (Picture-in-Picture)"
        >
          PiP
        </button>

        <button
          type="button"
          onClick={() => void alternarTelaCheia()}
          className="px-3 py-1.5 rounded bg-white/15 hover:bg-white/25 text-xs sm:text-sm font-medium"
        >
          {emTelaCheia ? 'Sair tela cheia' : 'Tela cheia'}
        </button>
      </div>
    </div>
  </div>

  {montado && proxSrc && <link rel="prefetch" as="video" href={proxSrc} />}
</div>
);
}

export { PlayerVideoJS as Player };
