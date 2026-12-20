'use client';

import { useEffect } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

// Só na TV: recebe comandos do celular (página /controle) pela mesma conta, via Realtime (broadcast, sem gastar banco).
export function ReceptorControle() {
  useEffect(() => {
    if (!document.documentElement.hasAttribute('data-tv')) return;
    let canal: ReturnType<typeof supabaseBrowser.channel> | null = null;
    let vivo = true;
    (async () => {
      const { data } = await supabaseBrowser.auth.getUser();
      if (!data.user || !vivo) return;
      canal = supabaseBrowser.channel(`controle:${data.user.id}`, { config: { broadcast: { self: false } } });
      canal.on('broadcast', { event: 'cmd' }, ({ payload }) => {
        const c = String(payload?.c || '');
        const alvo = (document.activeElement as HTMLElement | null) || document.body;
        const setas: Record<string, string> = { cima: 'ArrowUp', baixo: 'ArrowDown', esquerda: 'ArrowLeft', direita: 'ArrowRight' };
        if (setas[c]) alvo.dispatchEvent(new KeyboardEvent('keydown', { key: setas[c], bubbles: true, cancelable: true }));
        else if (c === 'ok') (document.activeElement as HTMLElement | null)?.click?.();
        else if (c === 'voltar') window.history.back();
        else if (c === 'playpause') {
          const v = document.querySelector('video') as HTMLVideoElement | null;
          if (v) { if (v.paused) v.play().catch(() => {}); else v.pause(); }
        } else if (c === 'mais10' || c === 'menos10') {
          const v = document.querySelector('video') as HTMLVideoElement | null;
          if (v) v.currentTime = Math.max(0, v.currentTime + (c === 'mais10' ? 10 : -10));
        }
      }).subscribe();
    })();
    return () => { vivo = false; if (canal) supabaseBrowser.removeChannel(canal); };
  }, []);
  return null;
}
