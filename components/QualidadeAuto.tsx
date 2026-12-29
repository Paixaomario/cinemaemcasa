'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { nivelPorVelocidade } from '@/lib/qualidadeAuto';

const COOKIE = 'cec_qualidade_auto';

function lerCookie(nome: string) {
  try { return document.cookie.match(new RegExp(`(?:^|; )${nome}=([^;]*)`))?.[1] ?? null; } catch { return null; }
}

// Mede a velocidade REAL do aparelho com um teste pequeno (até ~1,25 MB, no máximo 1 vez a cada 20 minutos) e guarda o resultado
// num cookie que o servidor lê ao abrir um filme/episódio (lib/versaoLeve.ts). Só vale se a pessoa deixou a qualidade em
// "Automática" (o padrão). Não mexe no player. Qualquer falha: não grava nada e o filme toca no original, como sempre.
export function QualidadeAuto() {
  const pathname = usePathname() || '';
  useEffect(() => {
    if (pathname.startsWith('/login') || pathname.startsWith('/redefinir-senha')) return;
    let cancelado = false;
    const escolha = lerCookie('cec_qualidade');
    if (escolha && escolha !== 'auto') return; // pessoa escolheu um nível fixo
    const medir = async (forcar = false) => {
      try {
        const ultima = Number(localStorage.getItem('cec-q-auto-em') || 0);
        if (!forcar && Date.now() - ultima < 20 * 60_000 && lerCookie(COOKIE) !== null) return;
        const lento = async (bytes: number) => {
          const t0 = performance.now();
          const r = await fetch(`/api/velocidade?b=${bytes}&t=${Date.now()}`, { cache: 'no-store' });
          const reader = r.body?.getReader();
          if (!reader) throw new Error('sem leitor');
          let recebido = 0; let tPrimeiro = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (tPrimeiro === 0 && value) tPrimeiro = performance.now();
            if (value) recebido += value.length;
            if (done) break;
          }
          const dt = Math.max(performance.now() - (tPrimeiro || t0), 15);
          return { mbps: (recebido * 8) / dt / 1000, ms: performance.now() - t0 };
        };
        let m = await lento(250_000);
        if (m.ms < 1000) { const m2 = await lento(1_000_000); m = { mbps: Math.max(m.mbps, m2.mbps), ms: m2.ms }; } // rápido: confirma com um teste maior
        if (cancelado) return;
        const con = (navigator as any).connection;
        const nivel = nivelPorVelocidade(m.mbps, { economiaDados: !!con?.saveData, tipo: con?.effectiveType });
        document.cookie = `${COOKIE}=${nivel}; path=/; max-age=1800; samesite=lax`;
        localStorage.setItem('cec-q-auto-em', String(Date.now()));
        localStorage.setItem('cec-q-auto-medida', `${Math.round(m.mbps * 10) / 10}|${nivel}`);
      } catch { /* sem medida: toca no original */ }
    };
    medir();
    const con = (navigator as any).connection;
    const mudou = () => medir(true);
    con?.addEventListener?.('change', mudou);
    return () => { cancelado = true; con?.removeEventListener?.('change', mudou); };
  }, [pathname]);
  return null;
}
