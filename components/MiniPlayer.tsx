'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { EVENTO_MINI, fecharMini, type MiniEstado } from '@/lib/miniPlayer';

// Janela flutuante (como o miniplayer do YouTube): o vídeo continua tocando num cantinho
// enquanto o usuário navega pelo catálogo. Não é usada na TV (lá o controle remoto não alcança).
export function MiniPlayer() {
  const [e, setE] = useState<MiniEstado | null>(null);
  const ref = useRef<HTMLVideoElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    try { const s = sessionStorage.getItem('cec-mini'); if (s) setE(JSON.parse(s)); } catch { /* ok */ }
    const h = (ev: Event) => setE((ev as CustomEvent).detail ?? null);
    window.addEventListener(EVENTO_MINI, h);
    return () => window.removeEventListener(EVENTO_MINI, h);
  }, []);

  const naTelaDeAssistir = pathname.includes('/assistir');
  useEffect(() => { if (e && naTelaDeAssistir) fecharMini(); }, [e, naTelaDeAssistir]);

  if (!e || naTelaDeAssistir) return null;
  const expandir = () => {
    const t = Math.floor(ref.current?.currentTime ?? e.t);
    const href = e.href.split('?')[0] + `?t=${t}`;
    fecharMini();
    router.push(href);
  };
  return (
    <div className="fixed z-[300] right-3 bottom-24 md:bottom-4 w-[62vw] sm:w-[40vw] md:w-[22rem] rounded-card overflow-hidden bg-black shadow-2xl ring-1 ring-white/20">
      <video
        ref={ref}
        src={e.src}
        autoPlay
        playsInline
        controls
        className="w-full aspect-video bg-black"
        onLoadedMetadata={(ev) => { const v = ev.currentTarget; if (e.t > 1 && v.currentTime < 1) v.currentTime = e.t; }}
      />
      <div className="flex items-center justify-between gap-2 px-2 py-1.5 bg-black/90">
        <button onClick={expandir} className="text-[0.8125rem] font-bold text-white truncate text-left flex-1" title="Voltar para a tela do filme">{e.titulo || 'Reproduzindo'}</button>
        <button onClick={expandir} aria-label="Expandir" className="text-white px-2 text-[1.125rem]">⤢</button>
        <button onClick={fecharMini} aria-label="Fechar" className="text-white px-2 text-[1.125rem]">✕</button>
      </div>
    </div>
  );
}
