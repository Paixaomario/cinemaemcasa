'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';
import { PartyChat } from './PartyChat';
import { normalizarUrlVideo } from './Player';
import type { PartyRoom } from '@/lib/types';

interface Props {
  room: PartyRoom;
  videoSrc: string | null;
  poster: string | null;
  titulo: string;
  exitHref: string;
}

// Agente "Assistir Juntos": até 5 convidados por sala. Somente o host
// (party_rooms.host_id) pode dar o play inicial — os demais veem o
// player travado até esse momento.
//
// CORREÇÃO: antes, o "iniciado" só mudava localmente pra quem CLICOU
// em iniciar — os convidados nunca sabiam que a sessão começou sem
// recarregar a página manualmente (pareciam travados "carregando").
// Agora todo mundo escuta a mudança em tempo real (Supabase Realtime).
// Também corrigido: o vídeo não tinha autoplay nem tratamento de erro.
export function PartyRoomClient({ room, videoSrc, poster, titulo, exitHref }: Props) {
  const [nome, setNome] = useState('');
  const [nomeConfirmado, setNomeConfirmado] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [iniciado, setIniciado] = useState(!!room.started_at);
  const [erroVideo, setErroVideo] = useState(false);
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canalRef = useRef<ReturnType<typeof supabaseBrowser.channel> | null>(null);
  const remoto = useRef(false);
  const iniciadoRef = useRef(iniciado);
  iniciadoRef.current = iniciado;
  const souHostRef = useRef(false);

  const enviar = (carga: Record<string, unknown>) => {
    canalRef.current?.send({ type: 'broadcast', event: 'sync', payload: carga });
  };

  // Canal de transmissão (broadcast): comandos de play/pause/pular chegam em
  // milissegundos, sem passar pelo banco. O vídeo já fica carregado para todos
  // enquanto esperam, então "iniciar" é instantâneo.
  useEffect(() => {
    if (!nomeConfirmado) return;
    const canal = supabaseBrowser.channel(`sala:${room.id}`, { config: { broadcast: { self: false } } });
    canalRef.current = canal;
    const aplicar = (p: any) => {
      const v = videoRef.current;
      if (!v) return;
      remoto.current = true;
      if (typeof p.t === 'number' && Math.abs(v.currentTime - p.t) > 0.7) v.currentTime = p.t;
      if (p.tipo === 'pause') v.pause();
      else if (p.tipo === 'play' || p.tipo === 'start' || p.tipo === 'estado') {
        if (p.tipo === 'estado' && p.tocando === false) v.pause();
        else v.play().catch(() => {});
      }
      setTimeout(() => (remoto.current = false), 500);
    };
    canal
      .on('broadcast', { event: 'sync' }, ({ payload }) => {
        if (payload.tipo === 'start') setIniciado(true);
        if (payload.tipo === 'pedir-estado') {
          const v = videoRef.current;
          if (souHostRef.current && v && iniciadoRef.current) enviar({ tipo: 'estado', t: v.currentTime, tocando: !v.paused });
          return;
        }
        if (payload.tipo === 'estado') setIniciado(true);
        aplicar(payload);
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') enviar({ tipo: 'pedir-estado' });
      });
    // o anfitrião reenvia a posição a cada 5s (corrige quem escorregou)
    const id = setInterval(() => {
      const v = videoRef.current;
      if (souHostRef.current && v && iniciadoRef.current && !v.paused) enviar({ tipo: 'estado', t: v.currentTime, tocando: true });
    }, 5000);
    return () => {
      clearInterval(id);
      supabaseBrowser.removeChannel(canal);
      canalRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nomeConfirmado, room.id]);

  useEffect(() => {
    supabaseBrowser.auth.getUser().then(({ data }) => setUserId(data.user?.id || null));
  }, []);

  useEffect(() => {
    const canal = supabaseBrowser
      .channel(`party_rooms:${room.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'party_rooms', filter: `id=eq.${room.id}` },
        (payload) => {
          if ((payload.new as { started_at?: string | null }).started_at) setIniciado(true);
        }
      )
      .subscribe();

    return () => {
      supabaseBrowser.removeChannel(canal);
    };
  }, [room.id]);

  useEffect(() => {
    // qualquer caminho que marque "iniciado" (broadcast ou banco) toca o vídeo já carregado
    if (iniciado && nomeConfirmado) videoRef.current?.play().catch(() => {});
  }, [iniciado, nomeConfirmado]);

  const souHost = userId === room.host_id;
  souHostRef.current = souHost;

  const iniciarSessao = async () => {
    // instantâneo: avisa todos e dá play antes de gravar no banco
    enviar({ tipo: 'start', t: 0 });
    setIniciado(true);
    videoRef.current?.play().catch(() => {});
    await supabaseBrowser
      .from('party_rooms')
      .update({ started_at: new Date().toISOString() })
      .eq('id', room.id);
    setIniciado(true);
  };

  if (!nomeConfirmado) {
    return (
      <div className="min-h-screen flex items-center justify-center px-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (nome.trim()) setNomeConfirmado(true);
          }}
          className="w-full max-w-[260px] text-center"
        >
          <p className="text-[0.8125rem] text-textmuted mb-3">
            Como você quer aparecer no chat desta sessão?
          </p>
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Seu nome"
            maxLength={30}
            required
            className="w-full bg-card border border-border rounded-card px-3 py-2.5 text-sm text-white text-center mb-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
          <button
            type="submit"
            className="focusable w-full bg-accent text-white text-sm font-medium rounded-card py-2.5"
          >
            Entrar na sessão
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col md:flex-row h-screen">
      <button
        onClick={() => router.push(exitHref)}
        aria-label="Sair"
        className="focusable absolute top-4 left-4 z-30 w-11 h-11 rounded-full bg-black/60 backdrop-blur flex items-center justify-center text-white"
      >
        <i className="ti ti-arrow-left text-xl" aria-hidden="true" />
      </button>

      <div className="flex-1 relative bg-black flex items-center justify-center">
        {erroVideo ? (
          <div className="text-center px-6">
            <i className="ti ti-alert-triangle text-3xl text-gold mb-2" aria-hidden="true" />
            <p className="text-sm text-white">Não foi possível carregar este vídeo.</p>
          </div>
        ) : (
          <video
            ref={videoRef}
            src={videoSrc ? normalizarUrlVideo(videoSrc) : undefined}
            poster={poster || undefined}
            controls={iniciado}
            preload="auto"
            playsInline
            autoPlay={iniciado}
            onError={() => setErroVideo(true)}
            onPlay={() => { if (!remoto.current && iniciado) enviar({ tipo: 'play', t: videoRef.current?.currentTime ?? 0 }); }}
            onPause={() => { if (!remoto.current && iniciado) enviar({ tipo: 'pause', t: videoRef.current?.currentTime ?? 0 }); }}
            onSeeked={() => { if (!remoto.current && iniciado) enviar({ tipo: videoRef.current?.paused ? 'pause' : 'play', t: videoRef.current?.currentTime ?? 0 }); }}
            className="w-full h-full"
          />
        )}
        {!iniciado && !erroVideo && (
          <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
            <div className="text-center px-6">
              <p className="text-[0.75rem] text-gold mb-3">
                {souHost ? 'Todos já estão com o vídeo carregando. Inicie quando quiser.' : 'Aguardando o anfitrião iniciar...'}
              </p>
              {souHost && (
                <button
                  onClick={iniciarSessao}
                  className="focusable bg-accent text-white text-sm font-medium rounded-card px-6 py-2.5"
                >
                  <i className="ti ti-player-play mr-1.5" aria-hidden="true" />
                  Iniciar para todos
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <PartyChat roomId={room.id} nome={nome} />
    </div>
  );
}
