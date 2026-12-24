'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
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
titulo = 'Reprodução',
subtitulo = null,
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
const videoRef = useRef<HTMLVideoElement | null>(null);
const ultimoSaveRef = useRef<number>(0);
const aplicouStartRef = useRef<boolean>(false);

const audioOpcoes = useMemo(
() => (audioTracks || []).map((a, i) => ({
  label: a.label || a.language || a.lang || `Áudio ${i + 1}`,
  url: normalizarUrlVideo(a.src || a.url),
})).filter((a) => Boolean(a.url)),
[audioTracks]
);

const [audioIdx, setAudioIdx] = useState<number>(-1);
const fonteAtiva = audioIdx >= 0 && audioOpcoes[audioIdx] ? audioOpcoes[audioIdx].url : src;

const videoSrc = useMemo(() => normalizarUrlVideo(fonteAtiva), [fonteAtiva]);
const posterSrc = useMemo(() => normalizarImagem(poster), [poster]);
const proxSrc = useMemo(() => normalizarUrlVideo(proximoSrc), [proximoSrc]);

const [montado, setMontado] = useState(false);
const [erroMsg, setErroMsg] = useState<string | null>(null);
const [tempo, setTempo] = useState(0);
const [duracao, setDuracao] = useState(0);
const [pausado, setPausado] = useState(true);
const [mostrarFila, setMostrarFila] = useState(false);

useEffect(() => {
setMontado(true);
}, []);

useEffect(() => {
const v = videoRef.current;
if (!v || !videoSrc) return;
setErroMsg(null);
aplicouStartRef.current = false;
v.src = videoSrc;
v.load();
}, [videoSrc]);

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
  // ignora falha transitória de rede
}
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

if (!videoSrc) {
return (
  <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center gap-4 p-6">
    <p className="text-lg font-medium">Nenhum vídeo configurado para este título.</p>
    <button onClick={() => router.push(exitHref)} className="px-4 py-2 rounded bg-zinc-800 hover:bg-zinc-700">
      Voltar
    </button>
  </div>
);
}

return (
<div className="relative w-screen h-screen bg-black text-white overflow-hidden select-none">
  <div className="absolute top-0 inset-x-0 z-20 flex items-center justify-between px-5 py-4 bg-gradient-to-b from-black/80 to-transparent">
    <div className="flex items-center gap-3 min-w-0">
      <button
        type="button"
        onClick={() => router.push(exitHref)}
        className="px-3 py-1.5 rounded bg-white/15 hover:bg-white/25 text-sm font-medium shrink-0"
      >
        ← Sair
      </button>
      <h1 className="text-sm sm:text-base font-semibold truncate">
        {subtitulo ? `${titulo} — ${subtitulo}` : titulo}
      </h1>
    </div>
    <div className="flex items-center gap-2 shrink-0">
      {audioOpcoes.length > 0 && (
        <button
          type="button"
          onClick={() => setAudioIdx((i) => (i + 1 >= audioOpcoes.length ? -1 : i + 1))}
          className="px-3 py-1.5 rounded bg-white/15 hover:bg-white/25 text-xs sm:text-sm"
        >
          Áudio: {audioIdx >= 0 ? audioOpcoes[audioIdx].label : 'Padrão'}
        </button>
      )}
      {proximos.length > 0 && (
        <button
          type="button"
          onClick={() => setMostrarFila((s) => !s)}
          className="px-3 py-1.5 rounded bg-white/15 hover:bg-white/25 text-xs sm:text-sm"
        >
          Próximos ({proximos.length})
        </button>
      )}
      {nextEpisodeHref && (
        <button
          type="button"
          onClick={() => router.push(nextEpisodeHref)}
          className="px-3 py-1.5 rounded bg-red-600 hover:bg-red-500 text-xs sm:text-sm font-medium"
        >
          Próximo →
        </button>
      )}
    </div>
  </div>

  {mostrarFila && proximos.length > 0 && (
    <div className="absolute top-16 right-5 z-30 w-72 max-h-80 overflow-y-auto rounded bg-zinc-950/95 border border-white/15 p-3 space-y-2">
      <p className="text-xs uppercase tracking-wider text-zinc-400">Na fila</p>
      {proximos.map((item, idx) => (
        <button
          key={`${item.href}-${idx}`}
          type="button"
          onClick={() => router.push(item.href)}
          className="w-full text-left text-sm px-2.5 py-2 rounded hover:bg-white/10 truncate"
        >
          {idx + 1}. {item.titulo}
        </button>
      ))}
    </div>
  )}

  {podePularAbertura && (
    <button
      type="button"
      onClick={() => {
        if (videoRef.current && aberturaFim !== null) {
          videoRef.current.currentTime = aberturaFim;
        }
      }}
      className="absolute bottom-20 right-6 z-30 px-4 py-2 rounded bg-white text-black font-semibold text-sm shadow-lg hover:bg-zinc-200"
    >
      Pular abertura →
    </button>
  )}

  {erroMsg ? (
    <div className="w-full h-full flex flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-base font-semibold text-red-400">{erroMsg}</p>
      <p className="text-xs text-zinc-400 max-w-xl break-all">{videoSrc}</p>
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
      controls
      playsInline
      preload="metadata"
      className="w-full h-full object-contain bg-black"
      onLoadedMetadata={handleLoadedMetadata}
      onTimeUpdate={handleTimeUpdate}
      onPlay={() => setPausado(false)}
      onPause={() => {
        setPausado(true);
        const v = videoRef.current;
        if (v) void salvarProgresso(v.currentTime || 0, v.duration || 0);
      }}
      onEnded={() => {
        if (nextEpisodeHref) router.push(nextEpisodeHref);
      }}
      onError={handleError}
    >
      {(subtitles || []).map((s, i) => {
        const subSrc = normalizarUrlVideo(s?.src || s?.url);
        if (!subSrc) return null;
        return (
          <track
            key={`${subSrc}-${i}`}
            kind="subtitles"
            src={subSrc}
            srcLang={s?.srclang || s?.lang || 'pt'}
            label={s?.label || 'Legenda'}
          />
        );
      })}
    </video>
  )}

  {montado && proxSrc && <link rel="prefetch" as="video" href={proxSrc} />}

  <div className="pointer-events-none absolute bottom-2 left-4 z-10 text-[11px] text-white/60 bg-black/50 px-2 py-0.5 rounded">
    {pausado ? 'Pausado' : 'Reproduzindo'} · {formatTempo(tempo)} / {formatTempo(duracao)}
  </div>
</div>
);
}

export { PlayerVideoJS as Player };
