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
      className={`fixed top-0 inset-x-0 z-[250] text-center text-[0.8125rem] font-medium py-1.5 px-3 ${offline ? 'bg-[#8B2A2A] text-white' : 'bg-[#2A6B45] text-white'}`}
    >
      {offline ? 'Sem internet. Você pode navegar pelo que já abriu, mas não assistir.' : 'Conexão restabelecida.'}
    </div>
  );
}
