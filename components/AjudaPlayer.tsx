'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Ajudas para quem está assistindo. Só OBSERVA o <video> criado pelo player (nunca altera o código dele) e qualquer falha aqui
// é engolida: o vídeo continua tocando normalmente. Funciona em celular, tablet, PC e TV (recursos sem suporte simplesmente não ligam).
//  1) "Toque para continuar" se o navegador bloqueou o play automático.
//  2) Mantém a tela acesa enquanto o filme toca (celular/tablet/PC).
//  3) Controles na tela de bloqueio / fone Bluetooth (play, pausa, ±10 s).
//  4) Aviso "Conexão instável" quando trava e tentativa automática de reconectar no mesmo ponto.
//  5) Aviso curto quando a rede do aparelho é muito lenta.
export function AjudaPlayer({ titulo, subtitulo, poster }: { titulo: string; subtitulo?: string; poster?: string | null }) {
  const [precisaToque, setPrecisaToque] = useState(false);
  const [travado, setTravado] = useState<'espera' | 'reconectando' | null>(null);
  const [lenta, setLenta] = useState(false);
  const [alvo, setAlvo] = useState<Element | null>(null);
  const botao = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let video: HTMLVideoElement | null = null;
    let parou = false;
    const limpezas: (() => void)[] = [];
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const depois = (fn: () => void, ms: number) => { const t = setTimeout(() => { timers.delete(t); try { fn(); } catch { /* ok */ } }, ms); timers.add(t); return t; };
    const atualizarAlvo = () => setAlvo(document.fullscreenElement || document.body);

    // aviso de rede lenta (só onde o navegador informa)
    try {
      const c = (navigator as any).connection;
      if (c && (c.saveData || /(^|-)2g$/.test(String(c.effectiveType || '')))) { setLenta(true); depois(() => setLenta(false), 7000); }
    } catch { /* sem suporte */ }

    const ligar = (v: HTMLVideoElement) => {
      video = v;
      const on = (ev: string, fn: () => void) => { v.addEventListener(ev, fn); limpezas.push(() => v.removeEventListener(ev, fn)); };
      let jaTocou = false;
      const inicio = Date.now();

      // 1) play automático bloqueado
      const tentarPlay = () => {
        if (parou || jaTocou || !v.paused || v.ended) return;
        if (Date.now() - inicio > 30000) return;
        v.play().then(() => undefined).catch(() => { if (!jaTocou && v.paused) { atualizarAlvo(); setPrecisaToque(true); } });
      };
      on('loadedmetadata', () => depois(tentarPlay, 1200));
      on('canplay', () => depois(tentarPlay, 600));
      on('playing', () => { jaTocou = true; setPrecisaToque(false); });
      if (v.readyState >= 1) depois(tentarPlay, 1200);

      // 2) tela acesa
      let trava: any = null;
      const pedir = async () => {
        try {
          const w = (navigator as any).wakeLock;
          if (!w || trava || document.visibilityState !== 'visible') return;
          trava = await w.request('screen');
          trava.addEventListener?.('release', () => { trava = null; });
        } catch { trava = null; }
      };
      const soltar = () => { try { trava?.release?.(); } catch { /* ok */ } trava = null; };
      on('playing', () => { void pedir(); });
      on('pause', soltar);
      on('ended', soltar);
      const aoVoltar = () => { if (document.visibilityState === 'visible' && !v.paused) void pedir(); };
      document.addEventListener('visibilitychange', aoVoltar);
      limpezas.push(() => { document.removeEventListener('visibilitychange', aoVoltar); soltar(); });

      // 3) controles de mídia do sistema
      try {
        const ms = (navigator as any).mediaSession;
        if (ms && typeof (window as any).MediaMetadata === 'function') {
          ms.metadata = new (window as any).MediaMetadata({
            title: titulo, artist: subtitulo || 'Cinema em Casa', album: 'Cinema em Casa',
            artwork: poster ? [{ src: poster, sizes: '512x512', type: 'image/jpeg' }] : []
          });
          const acao = (nome: string, fn: ((d: any) => void) | null) => { try { ms.setActionHandler(nome, fn); } catch { /* ação sem suporte */ } };
          acao('play', () => { void v.play().catch(() => undefined); });
          acao('pause', () => v.pause());
          acao('seekbackward', (d) => { v.currentTime = Math.max(0, v.currentTime - (d?.seekOffset || 10)); });
          acao('seekforward', (d) => { v.currentTime = Math.min(v.duration || Infinity, v.currentTime + (d?.seekOffset || 10)); });
          acao('seekto', (d) => { if (typeof d?.seekTime === 'number') v.currentTime = d.seekTime; });
          limpezas.push(() => { ['play', 'pause', 'seekbackward', 'seekforward', 'seekto'].forEach((n) => acao(n, null)); try { ms.metadata = null; } catch { /* ok */ } });
        }
      } catch { /* sem suporte */ }

      // 4) travou no meio do filme
      let espera: ReturnType<typeof setTimeout> | null = null;
      let reconectou = 0;
      const normal = () => { if (espera) { clearTimeout(espera); timers.delete(espera); espera = null; } setTravado(null); };
      const aoEsperar = () => {
        if (parou || v.paused || v.ended || !jaTocou) return;
        if (espera) return;
        espera = depois(() => {
          espera = null;
          if (v.paused || v.ended || v.readyState >= 3) return;
          setTravado('espera');
          // depois de ~25 s parado (e sem o usuário ter mexido na barra), tenta reconectar no mesmo ponto, no máximo 1 vez por minuto
          depois(() => {
            if (parou || v.paused || v.ended || v.readyState >= 3 || v.seeking) return;
            if (Date.now() - reconectou < 60000) return;
            reconectou = Date.now();
            const ponto = v.currentTime;
            setTravado('reconectando');
            const voltar = () => { v.removeEventListener('loadedmetadata', voltar); try { if (Number.isFinite(ponto) && ponto > 1) v.currentTime = ponto; } catch { /* ok */ } void v.play().catch(() => undefined); };
            v.addEventListener('loadedmetadata', voltar);
            limpezas.push(() => v.removeEventListener('loadedmetadata', voltar));
            try { v.load(); } catch { /* ok */ }
          }, 19000);
        }, 6000);
      };
      on('waiting', aoEsperar);
      on('stalled', aoEsperar);
      on('playing', normal);
      on('canplay', normal);
      on('pause', normal);
      on('ended', normal);
    };

    // o <video> é criado pelo player: procura por até 15 s
    let tentativas = 0;
    const busca = setInterval(() => {
      const v = document.querySelector('video');
      if (v) { clearInterval(busca); ligar(v); } else if (++tentativas > 30) clearInterval(busca);
    }, 500);
    document.addEventListener('fullscreenchange', atualizarAlvo);
    return () => {
      parou = true; clearInterval(busca);
      document.removeEventListener('fullscreenchange', atualizarAlvo);
      timers.forEach((t) => clearTimeout(t));
      limpezas.forEach((f) => { try { f(); } catch { /* ok */ } });
      video = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (precisaToque) botao.current?.focus(); }, [precisaToque]);

  const continuar = () => {
    const v = document.querySelector('video');
    setPrecisaToque(false);
    void v?.play().catch(() => undefined);
  };

  if (!alvo && !lenta) return null;
  const destino = alvo || (typeof document !== 'undefined' ? document.body : null);
  if (!destino) return null;
  return createPortal(
    <>
      {precisaToque && (
        <div className="fixed inset-0 z-[2147483000] flex items-center justify-center bg-black/60">
          <button ref={botao} type="button" onClick={continuar}
            className="focusable rounded-full bg-[#E8C97A] text-black font-bold text-[clamp(1.1rem,2vw,2rem)] px-8 py-4 shadow-[0_0_40px_rgba(232,201,122,0.45)]">
            ▶ Toque para continuar
          </button>
        </div>
      )}
      {(travado || lenta) && !precisaToque && (
        <div role="status" aria-live="polite" className="pointer-events-none fixed left-1/2 -translate-x-1/2 bottom-[14vh] z-[2147483000] rounded-full bg-black/80 border border-white/15 px-4 py-2 text-white text-[clamp(0.85rem,1.2vw,1.3rem)]">
          {travado === 'reconectando' ? 'Reconectando… vamos retomar do mesmo ponto' : travado === 'espera' ? 'Conexão instável… carregando' : 'Sua conexão está lenta. Se travar, aguarde: tentamos reconectar sozinhos.'}
        </div>
      )}
    </>,
    destino
  );
}
