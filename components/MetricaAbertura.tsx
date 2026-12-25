'use client';

import { useEffect } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

// Mede quanto o sistema demora para abrir em cada tipo de aparelho (TV, celular, tablet, PC).
// Envia no máximo 1 vez por sessão, sem nenhum dado pessoal; o banco guarda só 25% das amostras.
export function MetricaAbertura() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem('cec-metrica')) return;
      sessionStorage.setItem('cec-metrica', '1');
    } catch { return; }
    const enviar = () => {
      try {
        const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
        const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
        if (!nav || !fcp) return;
        const ua = navigator.userAgent;
        const tv = document.documentElement.hasAttribute('data-tv') || /web0s|webos|smart-?tv|tizen|hbbtv|aft[a-z]|bravia/i.test(ua);
        const aparelho = tv ? 'tv' : /ipad|tablet/i.test(ua) ? 'tablet' : /mobi|android|iphone/i.test(ua) ? 'celular' : 'pc';
        void supabaseBrowser.rpc('registrar_metrica', {
          p_aparelho: aparelho,
          p_rota: location.pathname.replace(/\d+/g, ':n'),
          p_ttfb: Math.round(nav.responseStart),
          p_fcp: Math.round(fcp),
          p_load: Math.round(nav.loadEventEnd || performance.now())
        });
      } catch { /* métrica nunca atrapalha */ }
    };
    const t = setTimeout(enviar, 4000);
    return () => clearTimeout(t);
  }, []);
  return null;
}
