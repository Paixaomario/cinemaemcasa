'use client';

import { useEffect } from 'react';

// Ao abrir a página do título, "esquenta" a conexão com o servidor do vídeo (DNS + TLS + redirecionamento)
// para o play começar mais rápido. Só uma requisição HEAD: nenhum byte do vídeo é baixado (não gasta banda).
export function PreAquecer({ url }: { url?: string | null }) {
  useEffect(() => {
    if (!url || !/^https?:\/\//i.test(url)) return;
    const alvo = url.trim().replace(/^http:\/\//i, 'https://');
    try {
      const origem = new URL(alvo).origin;
      const l = document.createElement('link');
      l.rel = 'preconnect'; l.href = origem; l.crossOrigin = 'anonymous';
      document.head.appendChild(l);
      fetch(alvo, { method: 'HEAD', mode: 'no-cors', cache: 'no-store' }).catch(() => {});
      return () => { l.remove(); };
    } catch { /* url inválida */ }
  }, [url]);
  return null;
}
