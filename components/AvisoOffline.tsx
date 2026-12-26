'use client';

import { useEffect, useState } from 'react';

// Faixa no topo quando a internet cai; some sozinha quando volta (e avisa que voltou).
export function AvisoOffline() {
  const [estado, setEstado] = useState<'ok' | 'offline' | 'voltou'>('ok');

  useEffect(() => {
    if (!navigator.onLine) setEstado('offline');
    let t: ReturnType<typeof setTimeout>;
    const cai = () => setEstado('offline');
    const volta = () => {
      setEstado('voltou');
      t = setTimeout(() => setEstado('ok'), 3000);
    };
    window.addEventListener('offline', cai);
    window.addEventListener('online', volta);
    return () => {
      window.removeEventListener('offline', cai);
      window.removeEventListener('online', volta);
      clearTimeout(t);
    };
  }, []);

  if (estado === 'ok') return null;
  const offline = estado === 'offline';
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[250] max-w-[92vw] flex items-center gap-3 rounded-full border border-white/15 bg-black/90 shadow-2xl px-5 py-2.5 text-[0.8125rem] md:text-[0.9rem] text-white"
    >
      <span className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${offline ? 'bg-[#e5484d]' : 'bg-[#3fb27f]'}`} aria-hidden="true" />
      <span>{offline ? 'Sem conexão com a internet. O que você já abriu continua aqui; para assistir, reconecte.' : 'Conexão de volta. Bom filme!'}</span>
      {offline && <button type="button" onClick={() => window.location.reload()} className="focusable shrink-0 rounded-full border border-gold/60 text-gold px-3 py-0.5 text-[0.75rem] font-semibold">Tentar de novo</button>}
    </div>
  );
}
