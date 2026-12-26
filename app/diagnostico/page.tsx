'use client';

import { useEffect, useState } from 'react';
import { registrarErroCliente } from '@/lib/erroCliente';

// Diagnóstico do aparelho (principalmente a TV LG): testa o que o navegador suporta e envia o resultado para o painel.
export default function DiagnosticoPage() {
  const [linhas, setLinhas] = useState<[string, string][]>([]);
  const [enviado, setEnviado] = useState(false);
  useEffect(() => {
    const t = (css: string) => { try { return typeof CSS !== 'undefined' && CSS.supports(css) ? 'sim' : 'não'; } catch { return 'não'; } };
    const ua = navigator.userAgent;
    const chrome = /(?:Chrome|Chromium)\/(\d+)/.exec(ua)?.[1] || '?';
    const webos = /Web0S|webOS/i.test(ua) ? (/webOS\.TV-(\d+)/.exec(ua)?.[1] || 'sim') : 'não';
    const l: [string, string][] = [
      ['Navegador (Chrome)', chrome], ['webOS', webos], ['Marca data-tv', document.documentElement.hasAttribute('data-tv') ? 'sim' : 'não'],
      ['Tela', `${screen.width}x${screen.height} @${window.devicePixelRatio}`], ['Memória (GB)', String((navigator as any).deviceMemory ?? '?')], ['Núcleos', String(navigator.hardwareConcurrency ?? '?')],
      ['color-mix()', t('color: color-mix(in srgb, red, blue)')], ['backdrop-filter', t('backdrop-filter: blur(4px)') === 'sim' || t('-webkit-backdrop-filter: blur(4px)') === 'sim' ? 'sim' : 'não'],
      ['aspect-ratio', t('aspect-ratio: 1 / 1')], ['gap em flex', t('gap: 1px')], ['clamp()', t('width: clamp(1px, 2px, 3px)')], ['inset', t('inset: 0')],
      ['View Transitions', typeof (document as any).startViewTransition === 'function' ? 'sim' : 'não'], ['IntersectionObserver', typeof IntersectionObserver !== 'undefined' ? 'sim' : 'não'],
      ['Service Worker', 'serviceWorker' in navigator ? 'sim' : 'não'], ['Tela cheia', typeof document.documentElement.requestFullscreen === 'function' ? 'sim' : 'não'],
      ['Reconhecimento de voz', (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition ? 'sim' : 'não'], ['MediaSource (vídeo)', typeof (window as any).MediaSource !== 'undefined' ? 'sim' : 'não'],
      ['Vídeo H.264', document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E"') || 'não'], ['Vídeo HEVC', document.createElement('video').canPlayType('video/mp4; codecs="hvc1.1.6.L93.B0"') || 'não']
    ];
    // velocidade bruta de renderização: quantos "quadros" em 500 ms
    let q = 0; const ini = performance.now();
    const f = () => { q++; if (performance.now() - ini < 500) requestAnimationFrame(f); else { l.push(['Quadros/s', String(q * 2)]); fim(); } };
    const fim = () => {
      setLinhas([...l]);
      // o banco guarda ~400 caracteres por registro: manda em 3 pedaços curtos
      const txt = l.map(([k, v]) => `${k}=${v}`).join(' | ');
      registrarErroCliente('diagnostico', new Error('DIAG1 ' + txt.slice(0, 350)));
      registrarErroCliente('diagnostico', new Error('DIAG2 ' + txt.slice(350, 700)));
      registrarErroCliente('diagnostico', new Error('DIAG3 UA=' + ua.slice(0, 340)));
      setEnviado(true);
    };
    requestAnimationFrame(f);
  }, []);
  return (
    <div className="px-6 md:px-10 pt-10 pb-16 max-w-[40rem]">
      <h1 className="font-heading font-bold text-2xl mb-1">Diagnóstico do aparelho</h1>
      <p className="text-white/60 text-sm mb-5">Testa o que este navegador suporta e envia o resultado para a equipe técnica.</p>
      {linhas.length === 0 ? <p className="text-white/70">Testando…</p> : (
        <ul className="text-[0.95rem]">
          {linhas.map(([k, v]) => <li key={k} className="flex justify-between gap-4 border-b border-border py-1.5"><span className="text-white/70">{k}</span><b className="text-right break-all">{v}</b></li>)}
        </ul>
      )}
      {enviado && <p className="mt-5 text-green-400 text-sm">Resultado enviado. Pode fechar esta tela.</p>}
    </div>
  );
}
