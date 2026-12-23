'use client';

import { perfilIdAtual, lerPerfilAtivo } from '@/lib/perfilAtivo';
import { urlSprite, posicaoQuadro } from '@/lib/miniaturas';
import { normalizarFaixas } from '@/lib/faixas';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { abrirMini } from '@/lib/miniPlayer';
import 'video.js/dist/video-js.css';
import { sairTelaCheia } from '@/lib/telaCheia';

// Tipagem do player mantida solta (sem importar um caminho interno do
// pacote video.js) — caminhos internos como 'video.js/dist/types/...'
// podem mudar entre versões e quebrar o build no Vercel. O player em
// si continua 100% funcional; só a checagem de tipo fica mais simples.
type VideoJsPlayer = {
  dispose: () => void;
  on: (evento: string, cb: (...args: unknown[]) => void) => void;
  currentTime: (segundos?: number) => number | undefined;
  one: (evento: string, cb: (...args: unknown[]) => void) => void;
  duration?: () => number | undefined;
};

interface Track {
  lang: string;
  url?: string;
}

interface Props {
  src: string | null;
  poster?: string | null;
  subtitles?: unknown;
  audioTracks?: unknown;
  nextEpisodeHref?: string | null;
  /** Arquivo do próximo episódio: começa a baixar em segundo plano perto do fim. */
  proximoSrc?: string | null;
  /** Próximos títulos da maratona (lista exibida no menu 🌙). */
  proximos?: { titulo: string; href: string }[];
  /** Marcas da abertura em segundos (tabela marcas_abertura); sem elas usa uma estimativa. */
  aberturaInicio?: number | null;
  aberturaFim?: number | null;
  contentId: string;
  userId?: string | null;
  /** Segundo em que retomar (de view_progress). */
  startAt?: number;
  exitHref: string;
  titulo?: string;
  subtitulo?: string;
}

// Agente de página de exibição: player construído sobre o Video.js
// (biblioteca madura, pensada para catálogos grandes — suporta MP4,
// HLS/DASH via plugins, controle de qualidade e é a mesma base usada
// por várias plataformas de streaming), com skin customizada nas cores
// da marca em vez do azul padrão do Video.js. Tela cheia, SEM rolagem
// vertical, botão Sair que volta para Filmes/Séries, legendas/áudio
// próprios flutuando sobre o vídeo, e próximo episódio automático.
export function PlayerVideoJS({
  src,
  poster,
  subtitles: subtitlesBruto,
  audioTracks: audioTracksBruto,
  nextEpisodeHref,
  proximoSrc,
  proximos,
  aberturaInicio,
  aberturaFim,
  contentId,
  userId,
  startAt,
  exitHref,
  titulo,
  subtitulo
}: Props) {
  const subtitles = normalizarFaixas(subtitlesBruto);
  const audioTracks = normalizarFaixas(audioTracksBruto);
  const videoElRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<VideoJsPlayer | null>(null);
  const router = useRouter();
  void exitHref; // a saída do player sempre leva para a Home
  const [countdown, setCountdown] = useState<number | null>(null);
  const [perguntaNota, setPerguntaNota] = useState(false);
  const avaliarFim = async (valor: 5 | 1) => {
    setPerguntaNota(false);
    if (!userId) return;
    const { supabaseBrowser } = await import('@/lib/supabase/client');
    const tipo = Number(contentId) < 0 ? 'series' : 'movie';
    await supabaseBrowser.from('ratings').upsert({ user_id: userId, content_id: `${tipo}-${Math.abs(Number(contentId))}`, content_type: tipo, rating: valor }, { onConflict: 'user_id,content_id' });
  };
  const [audioTrack, setAudioTrack] = useState(audioTracks?.[0]?.lang || '');
  const [subtitleTrack, setSubtitleTrack] = useState('off');
  const [playerPronto, setPlayerPronto] = useState(0);
  const retomarRef = useRef<number | null>(null);
  const [menuAberto, setMenuAberto] = useState(false);
  const autoplayRef = useRef(true);

  // Preferências do perfil: legenda/áudio padrão e próximo episódio automático.
  useEffect(() => {
    const pf = lerPerfilAtivo();
    if (!pf) return;
    autoplayRef.current = pf.autoplay !== false;
    const nomes: Record<string, string> = { pt: 'Português', en: 'Inglês', es: 'Espanhol' };
    const leg = pf.idioma_legenda && pf.idioma_legenda !== 'off' ? nomes[pf.idioma_legenda] : null;
    if (leg && subtitles.some((x) => x.lang === leg)) setSubtitleTrack(leg);
    const aud = pf.idioma_audio && pf.idioma_audio !== 'auto' ? nomes[pf.idioma_audio] : null;
    if (aud && audioTracks.some((x) => x.lang === aud)) setAudioTrack(aud);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Registro simples de erros (1 por tipo/título por sessão) para o admin ver em /admin/erros.
  const registrarErro = async (tipo: string, detalhe?: string) => {
    try {
      const chave = `erro_${tipo}_${contentId}`;
      if (sessionStorage.getItem(chave)) return;
      sessionStorage.setItem(chave, '1');
      if (!userId) return;
      const { supabaseBrowser } = await import('@/lib/supabase/client');
      await supabaseBrowser.from('erros_player').insert({
        user_id: userId,
        content_id: contentId,
        tipo,
        detalhe: (detalhe || '').slice(0, 300),
        aparelho: navigator.userAgent.slice(0, 160)
      });
    } catch {
      // registro de erro nunca pode atrapalhar o vídeo
    }
  };

  // Legenda escolhida no menu: liga o arquivo .vtt correspondente.
  useEffect(() => {
    const player = playerRef.current as any;
    if (!player) return;
    const lista = player.remoteTextTracks?.();
    if (lista) {
      for (let i = lista.length - 1; i >= 0; i--) player.removeRemoteTextTrack(lista[i]);
    }
    if (subtitleTrack === 'off') return;
    const faixa = subtitles.find((x) => x.lang === subtitleTrack);
    if (!faixa?.url) return;
    player.addRemoteTextTrack(
      { kind: 'subtitles', src: faixa.url.replace(/^http:/, 'https:'), srclang: 'pt', label: faixa.lang, default: true },
      false
    );
    const t = player.textTracks?.();
    if (t) setTimeout(() => { for (let i = 0; i < t.length; i++) if (t[i].label === faixa.lang) t[i].mode = 'showing'; }, 200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtitleTrack, playerPronto]);
  const [controlesVisiveis, setControlesVisiveis] = useState(true);
  const [erro, setErro] = useState<null | 'sem-arquivo' | 'falha' | 'lento' | 'codec' | 'indisponivel'>(src ? null : 'sem-arquivo');
  const [carregando, setCarregando] = useState(!!src);
  const [tentativa, setTentativa] = useState(0);
  const [tempoAtual, setTempoAtual] = useState(0);
  const ehEpisodio = Number(contentId) < 0;
  const timerInatividade = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [relatado, setRelatado] = useState(false);
  const relatarProblema = async () => {
    setRelatado(true);
    setMenu(null);
    try { sessionStorage.removeItem(`erro_relato_${contentId}`); } catch { /* ignora */ }
    await registrarErro('relato', `Relatado pelo usuário em ${Math.round(tempo)}s`);
    setTimeout(() => setRelatado(false), 3500);
  };
  // Modo cinema: o movimento do mouse não traz os controles de volta (só clique/toque/teclas).
  const [modoCinema, setModoCinema] = useState(false);
  const registrarMouse = () => { if (!modoCinema) registrarAtividade(); };
  const registrarAtividade = () => {
    setControlesVisiveis(true);
    if (timerInatividade.current) clearTimeout(timerInatividade.current);
    timerInatividade.current = setTimeout(() => setControlesVisiveis(false), document.documentElement.hasAttribute('data-tv') ? 8000 : 3000);
  };

  useEffect(() => {
    registrarAtividade();
    return () => {
      if (timerInatividade.current) clearTimeout(timerInatividade.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pular = (segundos: number) => {
    const atual = playerRef.current?.currentTime();
    if (typeof atual === 'number') playerRef.current?.currentTime(atual + segundos);
  };

  // Transmitir pra TV (Chromecast/AirPlay) — usa a API nativa do
  // navegador (RemotePlayback), sem precisar do SDK pago do Google
  // Cast. Funciona no Chrome/Edge (Chromecast) e Safari (AirPlay);
  // navegadores sem suporte simplesmente não mostram o botão.
  const [suportaTransmissao, setSuportaTransmissao] = useState(false);
  useEffect(() => {
    const video = videoElRef.current as (HTMLVideoElement & { remote?: unknown }) | null;
    setSuportaTransmissao(!!video && 'remote' in video);
  }, []);

  const transmitir = () => {
    const video = videoElRef.current as (HTMLVideoElement & {
      remote?: { prompt: () => Promise<void> };
    }) | null;
    video?.remote?.prompt().catch(() => {
      // Usuário cancelou o diálogo ou não há dispositivo disponível —
      // sem erro pra mostrar, é um fluxo normal.
    });
  };

  // Inicializa o Video.js uma vez por src.
  useEffect(() => {
    if (!videoElRef.current || !src) return;

    let ativo = true;
    let ultimoSegundoSalvo = -1;
    setErro(null);
    setCarregando(true);
    // Site é https: arquivo http:// seria BLOQUEADO pelo navegador
    // (carregava para sempre). Sobe para https quando possível.
    // Link direto do Archive (iaXXXX...) abre de imediato (sem redirecionamento): é tentado PRIMEIRO.
    // O endereço estável archive.org/download/... fica de reserva (serve se o arquivo mudou de servidor).
    // Filme em várias partes: o banco guarda "url1,url2". Toca a 1ª e, ao terminar, segue para a próxima.
    const partes = src.split(/,(?=https?:\/\/)/).map((x) => x.trim()).filter(Boolean);
    let parteAtual = 0;
    const srcSeguro = partes[0].replace(/^http:\/\//i, 'https://');
    const srcReserva = normalizarUrlVideo(partes[0]);
    let comecou = false;
    let timerTroca: ReturnType<typeof setTimeout> | undefined;
    // Cadeia de tentativas — a ordem que sempre funcionou vem primeiro:
    // (1) endereço estável archive.org/download (o Archive redireciona sozinho ao servidor atual);
    // (2) o link exatamente como está no banco; (3) modo CORS (só como último recurso: o Firefox pode
    // bloquear vídeo de outro domínio no modo normal). A troca acontece SÓ quando o navegador acusa
    // erro de verdade — nunca por tempo, para não interromper um download lento que está funcionando.
    const tentativas: { u: string; cors: boolean }[] = [{ u: srcReserva, cors: false }];
    if (srcReserva !== srcSeguro) tentativas.push({ u: srcSeguro, cors: false });
    tentativas.push({ u: srcReserva, cors: true });
    let idxTent = 0;
    const agendarTroca = () => { clearTimeout(timerTroca); };
    const trocarParaReserva = (): boolean => {
      if (comecou || idxTent + 1 >= tentativas.length) return false;
      idxTent++;
      const t = tentativas[idxTent];
      try {
        const pl = playerRef.current as unknown as { src: (o: { src: string; type: string }) => void; play?: () => Promise<void> | undefined; crossOrigin?: (v: string | null) => void } | null;
        if (!pl) return false;
        registrarErro('troca-link', `tentativa ${idxTent + 1}${t.cors ? ' (cors)' : ''} ` + t.u.slice(0, 170));
        pl.crossOrigin?.(t.cors ? 'anonymous' : null);
        pl.src({ src: t.u, type: guessType(t.u) });
        pl.play?.()?.catch?.(() => {});
        agendarTroca();
        return true;
      } catch { return false; }
    };
    agendarTroca();
    // Se em 25s o vídeo não começou, avisa e oferece tentar de novo/voltar.
    const limite = setTimeout(() => {
      if (ativo) { registrarErro('lento', (src || '').slice(0, 200)); setErro((e) => e ?? 'lento'); }
    }, 45_000);

    (async () => {
      // Arquivo já diagnosticado como inutilizável (removido do Archive, 10-bit, HEVC…): avisa em vez de tela preta.
      try {
        const idn = Math.abs(Number(contentId));
        if (idn) {
          const { supabaseBrowser } = await import('@/lib/supabase/client');
          const { data: rev } = await supabaseBrowser.from('video_revisao').select('problema').eq('tipo', Number(contentId) < 0 ? 'episodio' : 'filme').eq('ref_id', String(idn)).eq('ignorado', false).maybeSingle();
          const pb = String(rev?.problema || '');
          if (ativo && pb) {
            clearTimeout(limite);
            clearTimeout(timerTroca);
            setCarregando(false);
            setErro(/dark|404|nao-existe|restrito/.test(pb) ? 'indisponivel' : /10bit|hevc|av1|audio-sem-aac|vp9/.test(pb) ? 'codec' : 'falha');
            return;
          }
        }
      } catch { /* sem a checagem, segue normalmente */ }

      const videojs = (await import('video.js')).default;

      if (!ativo || !videoElRef.current) return;

      const player = videojs(videoElRef.current, {
        autoplay: true,
        controls: false,
        fluid: false,
        fill: true,
        preload: (typeof localStorage !== 'undefined' && localStorage.getItem('cec-economia') === '1') ? 'metadata' : 'auto',
        playbackRates: [0.5, 1, 1.25, 1.5, 2],
        sources: [{ src: tentativas[0].u, type: guessType(tentativas[0].u) }],
        poster: poster || undefined
      });

      playerRef.current = player;
      setPlayerPronto((n) => n + 1);

      // Retomar de onde parou (só se passou de 10s e não está no fim).
      const inicioEm = retomarRef.current ?? startAt;
      retomarRef.current = null;
      if (inicioEm && inicioEm > 3) {
        player.one('loadedmetadata', () => {
          const dur = player.duration?.();
          if (typeof dur === 'number' && dur > 0 && inicioEm < dur * 0.95) player.currentTime(inicioEm);
        });
      }

      // Tenta iniciar em tela cheia — navegadores só permitem isso
      // como resultado direto de um clique do usuário (aqui, o clique
      // em "Assistir" que trouxe até esta página); alguns navegadores
      // ainda assim bloqueiam por segurança, então isso é best-effort,
      // não uma garantia.
      player.one('play', async () => {
        try {
          // (a tela cheia do site é do documento inteiro e já foi pedida no clique em "Assistir";
          // pedir tela cheia de um elemento por cima disso deixava o vídeo preto ao sair)
          if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' } as FullscreenOptions);
        } catch {
          // Bloqueado pelo navegador — os controles normais continuam.
        }
        // Celular: gira sozinho para paisagem (Chrome/Android). O iOS
        // Safari não permite travar a orientação — limitação do sistema.
        try {
          const o = screen.orientation as ScreenOrientation & { lock?: (m: string) => Promise<void> };
          await o.lock?.('landscape');
        } catch {
          // sem suporte — ignora
        }
      });

      // Se o navegador bloquear o autoplay com som, tenta de novo mudo
      // e libera o som no primeiro toque — o usuário não precisa
      // apertar play.
      player.ready(() => {
        const p = player.play?.();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            player.muted?.(true);
            player.play?.()?.catch?.(() => {});
            const liberarSom = () => {
              player.muted?.(false);
              if (!document.fullscreenElement) document.documentElement.requestFullscreen?.()?.catch?.(() => {});
            };
            document.addEventListener('pointerdown', liberarSom, { once: true });
          });
        }
      });

      player.on('ended', () => {
        if (parteAtual + 1 < partes.length) {
          parteAtual++;
          const prox = normalizarUrlVideo(partes[parteAtual]);
          player.src({ src: prox, type: guessType(prox) });
          player.play?.()?.catch?.(() => {});
          return;
        }
        // Terminou: marca como concluído (sai de "Continuar assistindo").
        if (userId) saveProgress(player.currentTime() ?? 0, true);
        if (nextEpisodeHref && autoplayRef.current) setCountdown(10);
        else if (!nextEpisodeHref && userId) setPerguntaNota(true);
      });

      player.on('error', () => {
        if (trocarParaReserva()) return;
        const codigo = player.error?.()?.code;
        // 3 = decodificação, 4 = formato/fonte não suportada: quase sempre codec (HEVC, 10-bit, HDR).
        if (codigo === 3) {
          registrarErro('codec', `MediaError ${codigo} ` + (src || '').slice(0, 180));
          setErro('codec');
          setCarregando(false);
          return;
        }
        registrarErro('falha', `code=${codigo ?? '?'} ` + (src || '').slice(0, 200));
        setErro('falha');
        setCarregando(false);
      });
      const iniciou = () => {
        comecou = true;
        clearTimeout(timerTroca);
        clearTimeout(limite);
        setCarregando(false);
        setErro((e) => (e === 'lento' ? null : e));
      };
      player.on('playing', iniciou);
      // Só áudio, sem imagem: vídeo em H.265/HEVC (ou outro codec que o
      // navegador não decodifica) toca o som mas não tem largura de vídeo.
      player.on('playing', () => {
        setTimeout(() => {
          const v = videoElRef.current;
          if (ativo && v && !v.paused && v.readyState >= 2 && v.videoWidth === 0) { registrarErro('codec', (src || '').slice(0, 200)); setErro('codec'); }
        }, 3000);
      });
      player.on('loadeddata', iniciou);
      // Metadados chegaram mas o navegador não tem largura de imagem após 4 s → codec sem suporte.
      player.on('loadedmetadata', () => {
        setTimeout(() => {
          const v = videoElRef.current;
          if (ativo && v && v.readyState >= 1 && v.videoWidth === 0 && v.duration > 0) {
            registrarErro('codec', 'sem imagem após metadados ' + (src || '').slice(0, 170));
            setErro('codec');
          }
        }, 4000);
      });
      player.on('waiting', () => setCarregando(true));

      player.on('timeupdate', () => {
        setTempoAtual(Math.floor(player.currentTime() ?? 0));
        if (!userId) return;
        const t = player.currentTime();
        // CORREÇÃO DE PERFORMANCE: 'timeupdate' dispara várias vezes
        // por segundo — salvar no Supabase a cada disparo (sem limite
        // nenhum) sobrecarregava a rede durante a própria reprodução,
        // contribuindo pra travamentos. Agora salva no máximo 1x a
        // cada 30 segundos de vídeo (economiza chamadas do plano gratuito).
        if (typeof t === 'number' && Math.floor(t) % 30 === 0 && Math.floor(t) !== ultimoSegundoSalvo) {
          ultimoSegundoSalvo = Math.floor(t);
          const dur = player.duration?.();
          // Passou de 95%: considera assistido.
          saveProgress(t, typeof dur === 'number' && dur > 0 && t / dur > 0.95);
        }
      });
    })();

    return () => {
      ativo = false;
      clearTimeout(limite);
      clearTimeout(timerTroca);
      playerRef.current?.dispose();
      playerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, tentativa]);

  // Ao sair da tela de exibição, devolve a tela ao normal.
  useEffect(() => () => sairTelaCheia(), []);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      if (nextEpisodeHref) router.push(nextEpisodeHref);
      return;
    }
    const t = setTimeout(() => setCountdown((c) => (c ?? 0) - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown, nextEpisodeHref, router]);

  // Tabela real do banco: user_progress (watched_time, duration,
  // last_watched). Não existe coluna "terminou": terminar = salvar
  // watched_time igual à duração.
  const saveProgress = async (currentTime: number, finalizado = false) => {
    if (!userId) return;
    const { supabaseBrowser } = await import('@/lib/supabase/client');
    const dur = Math.floor(playerRef.current?.duration?.() ?? 0);
    const tempo = finalizado && dur > 0 ? dur : Math.floor(currentTime);
    await supabaseBrowser.from('user_progress').upsert(
      {
        user_id: userId,
        perfil_id: perfilIdAtual(),
        content_id: contentId,
        content_type: Number(contentId) < 0 ? 'episode' : 'movie',
        watched_time: tempo,
        duration: dur,
        last_watched: new Date().toISOString()
      },
      { onConflict: 'user_id,perfil_id,content_id' }
    );
  };

  // ---------- Controles próprios (estilo Netflix) ----------
  const [tocando, setTocando] = useState(false);
  const [duracao, setDuracao] = useState(0);
  const [tempo, setTempo] = useState(0);
  // Pular abertura sozinho (opção deste aparelho, só quando a abertura tem marcas cadastradas).
  useEffect(() => {
    if (!aberturaFim || !ehEpisodio) return;
    let ligado = false;
    try { ligado = localStorage.getItem('cec-auto-abertura') === '1'; } catch { /* ok */ }
    if (ligado && tempoAtual >= (aberturaInicio ?? 0) && tempoAtual < aberturaFim - 1) playerRef.current?.currentTime(aberturaFim);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Math.floor(tempoAtual)]);
  const [bufferAte, setBufferAte] = useState(0);
  const [volume, setVolume] = useState(1);
  const [mudo, setMudo] = useState(false);
  const [velocidade, setVelocidade] = useState(1);
  const [telaCheia, setTelaCheia] = useState(false);
  const [menu, setMenu] = useState<null | 'faixas' | 'vel' | 'mais'>(null);
  const mostrarRef = useRef(true);
  const menuRef = useRef<null | 'faixas' | 'vel' | 'mais'>(null);
  const menuAnteriorRef = useRef<null | 'faixas' | 'vel' | 'mais'>(null);
  // Controle remoto: ao abrir um menu o foco entra nele; ao fechar volta ao botão de play.
  useEffect(() => {
    if (menu) {
      setTimeout(() => raizRef.current?.querySelector<HTMLElement>('[data-menu-player] .focusable')?.focus({ preventScroll: true }), 50);
    } else if (menuAnteriorRef.current) {
      setTimeout(() => raizRef.current?.querySelector<HTMLElement>('[data-foco-inicial]')?.focus({ preventScroll: true }), 50);
    }
    menuAnteriorRef.current = menu;
  }, [menu]);

  // Temporizador de sono: pausa o vídeo depois de X minutos.
  const [sonoAte, setSonoAte] = useState<number | null>(null);
  const [avisoSono, setAvisoSono] = useState(false);
  useEffect(() => {
    if (!sonoAte) return;
    const t = setInterval(() => {
      if (Date.now() >= sonoAte) {
        (playerRef.current as any)?.pause();
        setSonoAte(null);
        setAvisoSono(true);
      }
    }, 5000);
    return () => clearInterval(t);
  }, [sonoAte]);

  // Limite diário de tela do perfil (minutos). Contado no aparelho, a cada 30 s de vídeo tocando.
  const [limiteAtingido, setLimiteAtingido] = useState(false);
  const [foraDoHorario, setForaDoHorario] = useState(false);
  // Horário permitido (perfil infantil): depois das X h (até as 6 h) o vídeo não toca.
  useEffect(() => {
    const pf = lerPerfilAtivo();
    const ate = pf?.horario_ate;
    if (!pf || !ate) return;
    const checar = () => {
      const h = new Date().getHours();
      if (h >= ate || h < 6) {
        (playerRef.current as any)?.pause();
        setForaDoHorario(true);
      }
    };
    checar();
    const t = setInterval(checar, 60000);
    return () => clearInterval(t);
  }, []);
  const tocandoRef = useRef(false);
  useEffect(() => { tocandoRef.current = tocando; }, [tocando]);
  useEffect(() => {
    const pf = lerPerfilAtivo();
    const limite = pf?.limite_minutos;
    if (!pf || !limite || limite <= 0) return;
    const chave = `tempo_tela_${pf.id}_${new Date().toISOString().slice(0, 10)}`;
    const usado = () => Number(localStorage.getItem(chave) || 0);
    const checar = () => {
      if (usado() >= limite) {
        (playerRef.current as any)?.pause();
        setLimiteAtingido(true);
      }
    };
    checar();
    const t = setInterval(() => {
      if (!tocandoRef.current) return;
      try { localStorage.setItem(chave, String(usado() + 0.5)); } catch { /* sem armazenamento */ }
      checar();
    }, 30000);
    return () => clearInterval(t);
  }, []);

  const minimizar = () => {
    const t = Math.floor(playerRef.current?.currentTime?.() ?? 0);
    saveProgress(t);
    abrirMini({ src: normalizarUrlVideo(src || ''), t, titulo: titulo || '', href: window.location.pathname });
    setMenu(null);
    router.push('/');
  };
  const entrarPip = () => {
    const v = videoElRef.current as (HTMLVideoElement & { requestPictureInPicture?: () => Promise<unknown> }) | null;
    v?.requestPictureInPicture?.().catch(() => { /* indisponível neste aparelho */ });
    setMenu(null);
  };
  const [previa, setPrevia] = useState<{ x: number; t: number } | null>(null);
  const [arrastando, setArrastando] = useState(false);
  // Pré-carrega o próximo episódio quando passar de 85% do atual (só em Wi-Fi/conexão boa).
  const [preCarregar, setPreCarregar] = useState(false);
  useEffect(() => {
    if (preCarregar || !proximoSrc || !duracao || tempo / duracao < 0.85) return;
    const con = (navigator as any).connection;
    if (con?.saveData || ['slow-2g', '2g', '3g'].includes(con?.effectiveType)) return;
    setPreCarregar(true);
  }, [tempo, duracao, proximoSrc, preCarregar]);
  // Miniaturas: sprite NOME-thumbs.jpg ao lado do vídeo (ver scripts/gerar-miniaturas.sh).
  const [spriteUrl, setSpriteUrl] = useState<string | null>(null);
  const spriteTestado = useRef(false);
  const carregarSprite = () => {
    if (spriteTestado.current || !src) return;
    spriteTestado.current = true;
    const url = urlSprite(normalizarUrlVideo(src));
    if (!url) return;
    const img = new Image();
    img.onload = () => setSpriteUrl(url);
    img.src = url; // se der erro, simplesmente fica sem miniatura
  };
  const [flash, setFlash] = useState<null | 'esq' | 'dir'>(null);
  const barraRef = useRef<HTMLDivElement>(null);
  const raizRef = useRef<HTMLDivElement>(null);
  const audioExtRef = useRef<HTMLAudioElement | null>(null);
  const ultimoToque = useRef(0);

  const fmt = (t: number) => {
    if (!isFinite(t) || t < 0) t = 0;
    const h = Math.floor(t / 3600);
    const m = Math.floor((t % 3600) / 60);
    const sg = Math.floor(t % 60);
    return `${h ? h + ':' + String(m).padStart(2, '0') : m}:${String(sg).padStart(2, '0')}`;
  };

  // liga os eventos do player aos estados da interface
  useEffect(() => {
    const id = setInterval(() => {
      const pl = playerRef.current as any;
      if (!pl || pl.isDisposed?.()) return;
      setTocando(!pl.paused());
      const d = pl.duration?.();
      if (typeof d === 'number' && isFinite(d)) setDuracao(d);
      setTempo(pl.currentTime?.() ?? 0);
      const b = pl.buffered?.();
      if (b && b.length) setBufferAte(b.end(b.length - 1));
      setVolume(pl.volume?.() ?? 1);
      setMudo(!!pl.muted?.());
    }, 250);
    const aoFs = () => {
      const cheia = !!document.fullscreenElement;
      setTelaCheia(cheia);
      registrarAtividade();
      // Ao SAIR da tela cheia alguns navegadores deixam a camada do <video> presa (só som, sem imagem,
      // sem menus). Recriar o <video> no mesmo ponto resolve. Só se estava tocando/pausado de verdade.
      if (!cheia) {
        setTimeout(() => {
          if (document.fullscreenElement) return;
          const pl = playerRef.current as any;
          const v = videoElRef.current;
          if (!pl || !v || v.readyState < 2) return;
          const t = pl.currentTime?.();
          if (typeof t === 'number' && t > 0) retomarRef.current = t;
          setTentativa((n) => n + 1);
        }, 400);
      }
    };
    document.addEventListener('fullscreenchange', aoFs);
    return () => {
      clearInterval(id);
      document.removeEventListener('fullscreenchange', aoFs);
    };
  }, []);

  const alternarPlay = () => {
    const pl = playerRef.current as any;
    if (!pl) return;
    if (pl.paused()) pl.play()?.catch?.(() => {});
    else pl.pause();
    registrarAtividade();
  };
  const irPara = (t: number) => {
    const pl = playerRef.current as any;
    if (!pl) return;
    pl.currentTime(Math.max(0, Math.min(t, (pl.duration?.() || t))));
    setTempo(t);
  };
  const alternarMudo = () => {
    const pl = playerRef.current as any;
    pl?.muted(!pl.muted());
  };
  const mudarVolume = (v: number) => {
    const pl = playerRef.current as any;
    if (!pl) return;
    pl.volume(Math.max(0, Math.min(1, v)));
    if (v > 0) pl.muted(false);
  };
  const alternarTelaCheia = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' } as FullscreenOptions);
    } catch {
      // sem suporte (iPhone) — ignora
    }
  };
  const mudarVelocidade = (v: number) => {
    (playerRef.current as any)?.playbackRate(v);
    setVelocidade(v);
    setMenu(null);
  };
  const posDaBarra = (clientX: number) => {
    const r = barraRef.current?.getBoundingClientRect();
    if (!r || !duracao) return { x: 0, t: 0 };
    const x = Math.max(0, Math.min(clientX - r.left, r.width));
    return { x, t: (x / r.width) * duracao };
  };

  // atalhos de teclado (como na Netflix) + navegação por controle remoto
  useEffect(() => {
    // Vizinho focável na direção da seta, só entre os controles visíveis do player.
    const vizinho = (atual: HTMLElement, dir: string): HTMLElement | null => {
      const a = atual.getBoundingClientRect();
      const ax = a.left + a.width / 2;
      const ay = a.top + a.height / 2;
      let melhor: HTMLElement | null = null;
      let nota = Infinity;
      raizRef.current?.querySelectorAll<HTMLElement>('.focusable').forEach((el) => {
        if (el === atual || el.closest('.pointer-events-none')) return;
        const r = el.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) return;
        const dx = r.left + r.width / 2 - ax;
        const dy = r.top + r.height / 2 - ay;
        const [principal, lateral] = dir === 'right' ? [dx, Math.abs(dy)] : dir === 'left' ? [-dx, Math.abs(dy)] : dir === 'down' ? [dy, Math.abs(dx)] : [-dy, Math.abs(dx)];
        if (principal <= 2) return;
        const n = principal + lateral * 2.5;
        if (n < nota) { nota = n; melhor = el; }
      });
      return melhor;
    };

    const aoTeclar = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      if (alvo && /INPUT|SELECT|TEXTAREA/.test(alvo.tagName)) return;
      const pl = playerRef.current as any;
      if (!pl) return;
      const k = e.key.toLowerCase();
      const ehSeta = k.startsWith('arrow');
      const emControle = !!alvo?.closest?.('.focusable') && !alvo.closest('.pointer-events-none') && (mostrarRef.current || menuRef.current !== null);
      const voltar = (k === 'escape' && !document.fullscreenElement) || e.keyCode === 461 || e.keyCode === 10009 || k === 'goback' || k === 'backspace';

      if (voltar && k !== 'backspace') {
        e.preventDefault();
        e.stopPropagation();
        if (menuRef.current !== null) setMenu(null); // Voltar fecha o menu antes de sair
        else router.push('/');
        return;
      }

      // Menu aberto mas o foco se perdeu (clique com mouse etc.): volta para o primeiro item do menu.
      if (ehSeta && menuRef.current !== null && !alvo?.closest?.('[data-menu-player]') && !alvo?.closest?.('.focusable')) {
        e.preventDefault();
        e.stopPropagation();
        raizRef.current?.querySelector<HTMLElement>('[data-menu-player] .focusable')?.focus({ preventScroll: true });
        return;
      }
      // Setas com foco num botão/menu: navegam entre os controles (não pulam o vídeo).
      if (ehSeta && emControle) {
        e.preventDefault();
        e.stopPropagation(); // impede a navegação geral do sistema de agir ao mesmo tempo
        const dir = k.replace('arrow', '');
        const prox = vizinho(alvo.closest('.focusable') as HTMLElement, dir);
        if (prox) prox.focus({ preventScroll: true });
        else if (dir === 'down' && menuRef.current === null) {
          // sai dos controles
          (document.activeElement as HTMLElement | null)?.blur();
        }
        registrarAtividade();
        return;
      }
      // Enter/espaço num botão = clique do próprio botão (não alterna o play também).
      if ((k === 'enter' || k === ' ') && alvo?.closest?.('.focusable')) return;

      if (k === ' ' || k === 'k' || k === 'enter') { e.preventDefault(); alternarPlay(); registrarAtividade(); }
      else if (k === 'arrowleft' || k === 'j') { e.stopPropagation(); pular(-10); registrarAtividade(); }
      else if (k === 'arrowright' || k === 'l') { e.stopPropagation(); pular(10); registrarAtividade(); }
      else if (k === 'arrowup' || k === 'arrowdown') {
        e.preventDefault();
        e.stopPropagation();
        // Sem controles na tela: mostra e leva o foco ao play (depois as setas navegam pelos botões).
        registrarAtividade();
        setTimeout(() => raizRef.current?.querySelector<HTMLElement>('[data-foco-inicial]')?.focus({ preventScroll: true }), 60);
      }
      else if (k === 'm') alternarMudo();
      else if (k === 'f') alternarTelaCheia();
      else if (k === 'c') setSubtitleTrack((t) => (t === 'off' && subtitles[0] ? subtitles[0].lang : 'off'));
    };
    window.addEventListener('keydown', aoTeclar, true); // captura: roda antes da navegação geral
    return () => window.removeEventListener('keydown', aoTeclar, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtitleTrack]);

  // Áudio alternativo (arquivo de áudio separado por idioma) sincronizado com o vídeo.
  useEffect(() => {
    const pl = playerRef.current as any;
    const video = videoElRef.current;
    if (audioExtRef.current) {
      audioExtRef.current.pause();
      audioExtRef.current = null;
    }
    if (video) video.muted = !!pl?.muted?.();
    const faixa = audioTracks.find((a) => a.lang === audioTrack);
    if (!pl || !faixa?.url || audioTrack === audioTracks[0]?.lang) return;
    const el = new Audio(faixa.url.replace(/^http:/, 'https:'));
    el.preload = 'auto';
    audioExtRef.current = el;
    const sync = () => {
      if (Math.abs(el.currentTime - pl.currentTime()) > 0.35) el.currentTime = pl.currentTime();
    };
    const ligar = () => { sync(); el.playbackRate = pl.playbackRate(); if (!pl.paused()) el.play().catch(() => {}); };
    const pausar = () => el.pause();
    pl.on('play', ligar); pl.on('pause', pausar); pl.on('seeked', sync); pl.on('timeupdate', sync);
    pl.on('ratechange', () => (el.playbackRate = pl.playbackRate()));
    pl.muted(true);
    el.volume = pl.volume();
    ligar();
    return () => {
      pl.off('play', ligar); pl.off('pause', pausar); pl.off('seeked', sync); pl.off('timeupdate', sync);
      el.pause();
      pl.muted(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioTrack]);

  const aoClicarVideo = (e: React.PointerEvent) => {
    if (menu) { setMenu(null); return; }
    const agora = Date.now();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const lado = e.clientX - r.left < r.width / 3 ? 'esq' : e.clientX - r.left > (r.width * 2) / 3 ? 'dir' : null;
    if (e.pointerType === 'touch') {
      // toque duplo nas laterais = ±10s; toque simples mostra/esconde os controles
      if (agora - ultimoToque.current < 300 && lado) {
        pular(lado === 'esq' ? -10 : 10);
        setFlash(lado);
        setTimeout(() => setFlash(null), 450);
      } else {
        setControlesVisiveis((v) => !v);
        registrarAtividade();
      }
      ultimoToque.current = agora;
    } else {
      alternarPlay();
    }
  };

  const mostrar = controlesVisiveis || !tocando || menu !== null || arrastando;
  mostrarRef.current = mostrar;
  menuRef.current = menu;
  const pctTempo = duracao ? (tempo / duracao) * 100 : 0;
  const pctBuffer = duracao ? (bufferAte / duracao) * 100 : 0;
  const temFaixas = true;

  return (
    <div
      ref={raizRef}
      className="fixed inset-0 bg-black overflow-hidden cinema-player-skin select-none"
      onMouseMove={registrarMouse}
      onKeyDown={registrarAtividade}
      style={{ cursor: mostrar ? 'default' : 'none' }}
    >
      <div key={`${src}-${tentativa}`} className="w-full h-full">
      <div data-vjs-player className="w-full h-full">
        <video ref={videoElRef} className="video-js w-full h-full" playsInline {...{ "webkit-playsinline": "true" }} />
        {preCarregar && proximoSrc && (
          // Baixa o começo do próximo episódio em segundo plano (invisível e mudo).
          <video src={normalizarUrlVideo(proximoSrc)} preload={(typeof localStorage !== 'undefined' && localStorage.getItem('cec-economia') === '1') ? 'none' : 'auto'} muted playsInline aria-hidden="true" className="hidden" />
        )}
      </div>
      </div>

      {/* camada de clique no vídeo (play/pause no mouse; toques no celular) */}
      <div className="absolute inset-0 z-10" onPointerUp={aoClicarVideo} />

      {flash && (
        <div className={`absolute top-0 bottom-0 z-20 w-1/3 flex items-center justify-center pointer-events-none ${flash === 'esq' ? 'left-0' : 'right-0'}`}>
          <div className="bg-white/20 rounded-full w-24 h-24 flex items-center justify-center">
            <i className={`ti ${flash === 'esq' ? 'ti-rewind-backward-10' : 'ti-rewind-forward-10'} text-5xl text-white`} aria-hidden="true" />
          </div>
        </div>
      )}

      {carregando && !erro && (
        <div className="absolute inset-0 z-[25] flex flex-col items-center justify-center gap-3 pointer-events-none bg-black/40">
          <i className="ti ti-loader-2 animate-spin text-5xl text-gold" aria-hidden="true" />
          <p className="text-sm text-white/80">Carregando…</p>
        </div>
      )}

      {erro && (
        <div className="absolute inset-0 bg-black flex flex-col items-center justify-center gap-4 z-50 px-6 text-center">
          <i className="ti ti-alert-triangle text-4xl text-gold" aria-hidden="true" />
          <p className="text-sm text-white max-w-[360px]">
            {erro === 'codec'
              ? 'Este arquivo tem áudio, mas a imagem está em um formato (como H.265/HEVC ou 10-bit) que este aparelho não reproduz. O arquivo precisa ser convertido para H.264 + AAC. O administrador já foi avisado.'
              : erro === 'indisponivel'
              ? 'Este título está indisponível no momento (o arquivo foi removido da fonte). O administrador já foi avisado.'
              : erro === 'sem-arquivo'
              ? 'Este título ainda não tem arquivo de vídeo cadastrado.'
              : erro === 'lento'
                ? 'O vídeo está demorando para começar. Pode ser conexão lenta ou o arquivo estar indisponível.'
                : 'Não foi possível exibir este vídeo. O arquivo pode estar indisponível ou em um formato que o navegador não reproduz.'}
          </p>
          <div className="flex gap-3">
            {erro !== 'sem-arquivo' && (
              <button
                onClick={() => setTentativa((n) => n + 1)}
                className="focusable bg-white/10 border border-border text-white text-[0.8125rem] rounded-card px-5 py-2.5"
              >
                Tentar de novo
              </button>
            )}
            <button
              onClick={() => router.push('/')}
              className="focusable bg-accent text-white text-[0.8125rem] font-medium rounded-card px-5 py-2.5"
            >
              Voltar
            </button>
          </div>
        </div>
      )}

      {/* Pular abertura */}
      {ehEpisodio && !erro && (
        aberturaFim
          ? tempoAtual >= (aberturaInicio ?? 0) && tempoAtual < aberturaFim - 1
          : tempoAtual >= 5 && tempoAtual < 180
      ) && (
        <button
          onClick={() => (aberturaFim ? playerRef.current?.currentTime(aberturaFim) : pular(PULO_ABERTURA_S))}
          className="focusable absolute right-5 bottom-[7.5em] z-30 bg-black/70 border border-white/60 text-white text-[0.875rem] font-medium rounded-card px-5 py-2.5"
        >
          Pular abertura
        </button>
      )}

      {/* Saída de emergência: sempre visível, não depende dos controles (nem do estado do vídeo) */}
      <button
        onClick={() => { try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch { /* ok */ } router.push('/'); }}
        aria-label="Sair para o início"
        className="absolute top-2 right-2 z-[70] w-9 h-9 rounded-full bg-black/40 text-white/70 hover:text-white hover:bg-black/70 flex items-center justify-center"
      >
        <i className="ti ti-x text-xl" aria-hidden="true" />
      </button>

      {/* Topo: voltar + título */}
      <div
        className={`absolute top-0 inset-x-0 z-30 px-4 md:px-8 pt-4 pb-10 bg-gradient-to-b from-black/80 to-transparent flex items-center gap-4 transition-opacity duration-300 ${
          mostrar || carregando || erro ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <button
          onClick={() => router.push('/')}
          aria-label="Voltar"
          className="focusable w-11 h-11 rounded-full bg-black/50 flex items-center justify-center text-white shrink-0"
        >
          <i className="ti ti-arrow-left text-2xl" aria-hidden="true" />
        </button>
        {titulo && (
          <div className="min-w-0">
            <p className="text-[1rem] md:text-[1.25rem] font-bold truncate">{titulo}</p>
            {subtitulo && <p className="text-[0.75rem] md:text-[0.875rem] text-white/70 truncate">{subtitulo}</p>}
          </div>
        )}
      </div>

      {/* Centro (celular): voltar 10 / play / avançar 10 */}
      <div
        className={`md:hidden absolute inset-0 z-20 flex items-center justify-center gap-10 pointer-events-none transition-opacity duration-300 ${
          mostrar && !carregando ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <button onClick={() => pular(-10)} aria-label="Voltar 10 segundos" className="pointer-events-auto w-14 h-14 rounded-full bg-black/50 flex items-center justify-center">
          <i className="ti ti-rewind-backward-10 text-3xl" aria-hidden="true" />
        </button>
        <button onClick={alternarPlay} aria-label={tocando ? 'Pausar' : 'Reproduzir'} className="pointer-events-auto w-[72px] h-[72px] rounded-full bg-black/50 flex items-center justify-center">
          <i className={`ti ${tocando ? 'ti-player-pause-filled' : 'ti-player-play-filled'} text-4xl`} aria-hidden="true" />
        </button>
        <button onClick={() => pular(10)} aria-label="Avançar 10 segundos" className="pointer-events-auto w-14 h-14 rounded-full bg-black/50 flex items-center justify-center">
          <i className="ti ti-rewind-forward-10 text-3xl" aria-hidden="true" />
        </button>
      </div>

      {/* Barra inferior */}
      <div
        className={`absolute bottom-0 inset-x-0 z-30 px-4 md:px-8 pb-4 pt-16 bg-gradient-to-t from-black/90 via-black/50 to-transparent transition-opacity duration-300 ${
          mostrar ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* linha do tempo */}
        <div className="flex items-center gap-3 mb-2">
          <div
            ref={barraRef}
            className="relative flex-1 h-6 flex items-center cursor-pointer group touch-none"
            onPointerDown={(e) => {
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              setArrastando(true);
              const { t, x } = posDaBarra(e.clientX);
              setPrevia({ x, t });
              irPara(t);
            }}
            onPointerEnter={carregarSprite}
            onPointerMove={(e) => {
              carregarSprite();
              const { t, x } = posDaBarra(e.clientX);
              setPrevia({ x, t });
              if (arrastando) irPara(t);
            }}
            onPointerUp={() => setArrastando(false)}
            onPointerLeave={() => { if (!arrastando) setPrevia(null); }}
          >
            <div className="w-full h-1 group-hover:h-1.5 rounded bg-white/25 relative transition-all">
              <div className="absolute inset-y-0 left-0 rounded bg-white/35" style={{ width: `${pctBuffer}%` }} />
              <div className="absolute inset-y-0 left-0 rounded bg-[#E50914]" style={{ width: `${pctTempo}%` }} />
              <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#E50914] scale-0 group-hover:scale-100 transition-transform" style={{ left: `${pctTempo}%` }} />
            </div>
            {previa && (
              spriteUrl && duracao ? (
                <div
                  className="absolute bottom-8 -translate-x-1/2 pointer-events-none flex flex-col items-center"
                  style={{ left: Math.min(Math.max(previa.x, 88), (barraRef.current?.getBoundingClientRect().width || 400) - 88) }}
                >
                  <div
                    className="w-[160px] h-[90px] rounded border border-white/60 bg-black"
                    style={{
                      backgroundImage: `url(${spriteUrl})`,
                      backgroundSize: '1600px 900px',
                      backgroundPosition: posicaoQuadro(previa.t, duracao)
                    }}
                  />
                  <span className="mt-1 bg-black/90 text-[0.75rem] px-2 py-0.5 rounded">{fmt(previa.t)}</span>
                </div>
              ) : (
                <div className="absolute -top-8 -translate-x-1/2 bg-black/90 text-[0.75rem] px-2 py-1 rounded pointer-events-none" style={{ left: previa.x }}>
                  {fmt(previa.t)}
                </div>
              )
            )}
          </div>
          <span className="text-[0.8125rem] md:text-[0.9375rem] tabular-nums text-white/90 w-[64px] text-right">
            -{fmt(Math.max(0, duracao - tempo))}
          </span>
        </div>

        {/* botões */}
        <div className="flex items-center gap-1 md:gap-3 relative">
          <button data-foco-inicial onClick={alternarPlay} aria-label={tocando ? 'Pausar' : 'Reproduzir'} className="focusable w-11 h-11 flex items-center justify-center">
            <i className={`ti ${tocando ? 'ti-player-pause-filled' : 'ti-player-play-filled'} text-3xl`} aria-hidden="true" />
          </button>
          <button onClick={() => pular(-10)} aria-label="Voltar 10 segundos" className="focusable w-11 h-11 flex items-center justify-center">
            <i className="ti ti-rewind-backward-10 text-3xl" aria-hidden="true" />
          </button>
          <button onClick={() => pular(10)} aria-label="Avançar 10 segundos" className="focusable w-11 h-11 flex items-center justify-center">
            <i className="ti ti-rewind-forward-10 text-3xl" aria-hidden="true" />
          </button>
          <div className="hidden md:flex items-center gap-2 group/vol">
            <button onClick={alternarMudo} aria-label={mudo ? 'Ativar som' : 'Silenciar'} className="focusable w-11 h-11 flex items-center justify-center">
              <i className={`ti ${mudo || volume === 0 ? 'ti-volume-3' : volume < 0.5 ? 'ti-volume-2' : 'ti-volume'} text-3xl`} aria-hidden="true" />
            </button>
            <input
              type="range" min={0} max={1} step={0.05}
              value={mudo ? 0 : volume}
              onChange={(e) => mudarVolume(Number(e.target.value))}
              aria-label="Volume"
              className="w-24 accent-white"
            />
          </div>

          <div className="flex-1" />

          {nextEpisodeHref && (
            <button onClick={() => router.push(nextEpisodeHref)} className="focusable flex items-center gap-1 h-11 px-2 text-[0.875rem]" aria-label="Próximo episódio">
              <i className="ti ti-player-skip-forward-filled text-2xl" aria-hidden="true" />
              <span className="hidden md:inline">Próximo episódio</span>
            </button>
          )}
          <button onClick={() => setMenu((m) => (m === 'faixas' ? null : 'faixas'))} aria-label="Áudio e legendas" className="focusable flex items-center gap-1 h-11 px-2">
            <i className="ti ti-badge-cc text-3xl" aria-hidden="true" />
            <span className="hidden md:inline text-[0.875rem]">Áudio e legendas</span>
          </button>
          <button onClick={() => setMenu((m) => (m === 'vel' ? null : 'vel'))} aria-label="Velocidade" className="focusable flex items-center gap-1 h-11 px-2">
            <i className="ti ti-gauge text-3xl" aria-hidden="true" />
            <span className="hidden md:inline text-[0.875rem]">{velocidade}x</span>
          </button>
          <button onClick={() => setMenu((m) => (m === 'mais' ? null : 'mais'))} aria-label="Mais opções (sono, miniatura)" className="focusable w-11 h-11 flex items-center justify-center">
            <i className={`ti ti-moon text-3xl ${sonoAte ? 'text-gold' : ''}`} aria-hidden="true" />
          </button>
          {suportaTransmissao && (
            <button onClick={transmitir} aria-label="Transmitir para TV" className="focusable w-11 h-11 flex items-center justify-center">
              <i className="ti ti-device-tv text-3xl" aria-hidden="true" />
            </button>
          )}
          {typeof document !== 'undefined' && !document.documentElement.hasAttribute('data-tv') && (
            <button onClick={minimizar} aria-label="Janela flutuante" title="Janela flutuante" className="focusable w-11 h-11 flex items-center justify-center">
              <i className="ti ti-picture-in-picture text-3xl" aria-hidden="true" />
            </button>
          )}
          <button onClick={alternarTelaCheia} aria-label={telaCheia ? 'Sair da tela cheia' : 'Tela cheia'} className="focusable w-11 h-11 flex items-center justify-center">
            <i className={`ti ${telaCheia ? 'ti-minimize' : 'ti-maximize'} text-3xl`} aria-hidden="true" />
          </button>

          {/* menu Áudio e legendas */}
          {menu === 'faixas' && temFaixas && (
            <div data-menu-player className="absolute bottom-14 right-0 bg-black/95 border border-white/15 rounded-card p-4 w-[min(92vw,420px)] grid grid-cols-2 gap-4 text-[0.875rem] max-h-[50vh] overflow-y-auto">
              <div>
                <p className="font-bold mb-2">Áudio</p>
                {audioTracks.length === 0 ? (
                  <p className="text-white/60 text-[0.8125rem]">Original (único disponível)</p>
                ) : (
                  audioTracks.map((a) => (
                    <button key={a.lang} onClick={() => setAudioTrack(a.lang)} className="focusable flex items-center gap-2 w-full text-left py-1.5">
                      <span className="w-4">{audioTrack === a.lang ? '✓' : ''}</span>
                      {a.lang}
                    </button>
                  ))
                )}
              </div>
              <div>
                <p className="font-bold mb-2">Legendas</p>
                <button onClick={() => setSubtitleTrack('off')} className="focusable flex items-center gap-2 w-full text-left py-1.5">
                  <span className="w-4">{subtitleTrack === 'off' ? '✓' : ''}</span>
                  Desativadas
                </button>
                {subtitles.map((sb) => (
                  <button key={sb.lang} onClick={() => setSubtitleTrack(sb.lang)} className="focusable flex items-center gap-2 w-full text-left py-1.5">
                    <span className="w-4">{subtitleTrack === sb.lang ? '✓' : ''}</span>
                    {sb.lang}
                  </button>
                ))}
                {subtitles.length === 0 && <p className="text-white/60 text-[0.8125rem] mt-1">Sem legendas neste título</p>}
              </div>
            </div>
          )}
          {menu === 'mais' && (
            <div data-menu-player className="absolute bottom-14 right-0 bg-black/95 border border-white/15 rounded-card p-3 flex flex-col text-[0.875rem] min-w-[220px]">
              <p className="font-bold px-2 pb-1">Desligar em</p>
              {[0, 15, 30, 45, 60, 90].map((m) => (
                <button
                  key={m}
                  onClick={() => { setSonoAte(m ? Date.now() + m * 60000 : null); setMenu(null); }}
                  className="focusable flex items-center gap-2 px-2 py-1.5 text-left"
                >
                  <span className="w-4">{(m === 0 && !sonoAte) ? '✓' : ''}</span>
                  {m === 0 ? 'Desativado' : `${m} minutos`}
                </button>
              ))}
              {proximos && proximos.length > 0 && (
                <div className="mt-1 pt-1 border-t border-white/15 max-w-[300px]">
                  <p className="font-bold px-2 pb-1">Próximos da maratona</p>
                  {proximos.slice(0, 5).map((p, i) => (
                    <button key={p.href} onClick={() => router.push(p.href)} className="focusable flex items-center gap-2 px-2 py-1.5 text-left w-full">
                      <span className="w-4 text-white/60">{i + 1}</span>
                      <span className="truncate">{p.titulo}</span>
                    </button>
                  ))}
                </div>
              )}
              <button
                onClick={relatarProblema}
                className="focusable flex items-center gap-2 px-2 py-1.5 mt-1 border-t border-white/15 text-left"
              >
                <i className="ti ti-flag text-xl" aria-hidden="true" />
                Relatar problema neste título
              </button>
              <button
                onClick={() => { setMenu(null); alert('Se o vídeo travou:\n1) Aguarde alguns segundos: arquivos novos podem demorar a iniciar.\n2) Pause e dê play, ou use ⟲ 10 s.\n3) Feche e abra de novo o título.\n4) Teste outro aparelho/Wi-Fi.\n\nJá avisamos o administrador sobre este título.'); relatarProblema(); }}
                className="focusable flex items-center gap-2 px-2 py-1.5 mt-1 border-t border-white/15 text-left"
              >
                <i className="ti ti-help text-xl" aria-hidden="true" />
                Meu vídeo travou
              </button>
              <button
                onClick={() => { setModoCinema((v) => !v); setControlesVisiveis(false); setMenu(null); }}
                className="focusable flex items-center gap-2 px-2 py-1.5 mt-1 border-t border-white/15 text-left"
              >
                <i className="ti ti-movie text-xl" aria-hidden="true" />
                {modoCinema ? 'Desativar modo cinema' : 'Modo cinema (tela limpa)'}
              </button>
              {typeof document !== 'undefined' && !document.documentElement.hasAttribute('data-tv') && (
                <button onClick={minimizar} className="focusable flex items-center gap-2 px-2 py-1.5 mt-1 border-t border-white/15 text-left">
                  <i className="ti ti-arrow-down-right text-xl" aria-hidden="true" />
                  Miniplayer (continuar navegando)
                </button>
              )}
              {'pictureInPictureEnabled' in document && (document as any).pictureInPictureEnabled && (
                <button onClick={entrarPip} className="focusable flex items-center gap-2 px-2 py-1.5 mt-1 border-t border-white/15 text-left">
                  <i className="ti ti-picture-in-picture text-xl" aria-hidden="true" />
                  Janela flutuante
                </button>
              )}
            </div>
          )}
          {menu === 'vel' && (
            <div data-menu-player className="absolute bottom-14 right-0 bg-black/95 border border-white/15 rounded-card p-3 flex flex-col text-[0.875rem]">
              <p className="font-bold px-2 pb-1">Velocidade</p>
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map((v) => (
                <button key={v} onClick={() => mudarVelocidade(v)} className="focusable flex items-center gap-2 px-2 py-1.5 text-left">
                  <span className="w-4">{velocidade === v ? '✓' : ''}</span>
                  {v === 1 ? 'Normal' : `${v}x`}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {relatado && (
        <div role="status" className="absolute left-1/2 -translate-x-1/2 bottom-[9em] z-[60] bg-black/85 border border-gold text-white text-[0.9375rem] rounded-card px-5 py-3">
          Obrigado! O administrador foi avisado.
        </div>
      )}

      {nextEpisodeHref && countdown === null && duracao > 60 && duracao - tempo <= 25 && duracao - tempo > 0 && !erro && (
        <button
          onClick={() => router.push(nextEpisodeHref)}
          className="focusable absolute right-5 bottom-[8em] z-30 bg-white text-black text-[0.9375rem] font-bold rounded-card px-6 py-3 flex items-center gap-2"
        >
          <i className="ti ti-player-skip-forward-filled text-xl" aria-hidden="true" />
          Próximo episódio
        </button>
      )}

      {avisoSono && (
        <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center gap-3 z-50 text-center px-6">
          <i className="ti ti-moon text-5xl text-gold" aria-hidden="true" />
          <p className="text-lg">Temporizador encerrado. Boa noite!</p>
          <button onClick={() => { setAvisoSono(false); (playerRef.current as any)?.play(); }} className="focusable bg-accent text-white rounded-card px-6 py-2.5">Continuar assistindo</button>
          <button onClick={() => router.push('/')} className="focusable text-white/80 underline py-2">Sair</button>
        </div>
      )}
      {foraDoHorario && (
        <div className="absolute inset-0 bg-black flex flex-col items-center justify-center gap-3 z-[60] text-center px-6">
          <i className="ti ti-moon-stars text-5xl text-gold" aria-hidden="true" />
          <p className="text-lg font-medium">Já passou da hora de assistir</p>
          <p className="text-sm text-white/70 max-w-xs">Este perfil só assiste até o horário combinado. Um responsável pode mudar em Gerenciar perfis.</p>
          <button onClick={() => router.push('/')} className="focusable bg-accent text-white rounded-card px-6 py-2.5">Voltar ao início</button>
        </div>
      )}
      {limiteAtingido && (
        <div className="absolute inset-0 bg-black flex flex-col items-center justify-center gap-3 z-[60] text-center px-6">
          <i className="ti ti-clock-pause text-5xl text-gold" aria-hidden="true" />
          <p className="text-lg font-medium">O tempo de tela de hoje acabou</p>
          <p className="text-sm text-white/70 max-w-xs">Amanhã você pode assistir de novo. Um responsável pode mudar esse limite em Gerenciar perfis.</p>
          <button onClick={() => router.push('/')} className="focusable bg-accent text-white rounded-card px-6 py-2.5">Voltar ao início</button>
        </div>
      )}

      {perguntaNota && (
        <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center gap-4 z-40">
          <p className="text-[1.25rem] font-heading font-bold text-white">Gostou{titulo ? ` de “${titulo}”` : ''}?</p>
          <div className="flex gap-3">
            <button onClick={() => avaliarFim(5)} className="focusable bg-gold text-black font-bold rounded-card px-6 py-2.5">👍 Gostei</button>
            <button onClick={() => avaliarFim(1)} className="focusable bg-white/15 text-white rounded-card px-6 py-2.5">👎 Não gostei</button>
          </div>
          <button onClick={() => { setPerguntaNota(false); router.push('/'); }} className="focusable text-white/70 text-[0.9375rem] px-4 py-2">Pular e sair</button>
        </div>
      )}

      {countdown !== null && nextEpisodeHref && (
        <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center gap-3 z-40">
          <p className="text-sm text-textmuted">Próximo episódio em {countdown}s</p>
          <div className="flex gap-2">
            <button
              onClick={() => router.push(nextEpisodeHref)}
              className="focusable bg-accent text-white text-[0.8125rem] font-medium rounded-card px-5 py-2"
            >
              Assistir agora
            </button>
            <button
              onClick={() => setCountdown(null)}
              className="focusable bg-white/10 border border-border text-white text-[0.8125rem] rounded-card px-5 py-2"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Links diretos do Archive.org (https://ia801706.us.archive.org/11/items/ID/ARQUIVO)
 * apontam para UM servidor específico — quando o Archive muda o arquivo
 * de servidor, o link para de funcionar. O endereço estável
 * https://archive.org/download/ID/ARQUIVO redireciona sempre para o
 * servidor certo. Também sobe http:// para https://.
 */
export function normalizarUrlVideo(src: string): string {
  let url = src.split(/,(?=https?:\/\/)/)[0].trim().replace(/^http:\/\//i, 'https://');
  const m = url.match(/^https:\/\/ia\d+\.[a-z]+\.archive\.org\/\d+\/items\/([^/]+)\/(.+)$/i);
  if (m) url = `https://archive.org/download/${m[1]}/${m[2]}`;
  return url;
}

const PULO_ABERTURA_S = 90;

function guessType(src: string): string {
  if (src.endsWith('.m3u8')) return 'application/x-mpegURL';
  if (src.endsWith('.mpd')) return 'application/dash+xml';
  return 'video/mp4';
}

export { PlayerVideoJS as Player };
