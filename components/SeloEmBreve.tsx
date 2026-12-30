'use client';

import { useEffect, useState } from 'react';
import { titulosEmBreve } from '@/lib/emBreve';

// Selo "EM BREVE" sobre a capa de títulos sem vídeo no momento (volta sozinho quando o vídeo é reposto).
// Deve ficar dentro de um contêiner `relative` com `overflow-hidden`, em cima da imagem.
export function SeloEmBreve({ tipo, id }: { tipo: 'movie' | 'series'; id: number }) {
  const [sim, setSim] = useState(false);
  useEffect(() => {
    if (!id) return;
    let vivo = true;
    titulosEmBreve().then((s) => vivo && setSim((tipo === 'series' ? s.series : s.filmes).has(id)));
    return () => { vivo = false; };
  }, [tipo, id]);
  if (!sim) return null;
  return (
    <>
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-black/45" />
      <span className="pointer-events-none absolute inset-x-0 bottom-[14%] flex justify-center">
        <span className="rounded border border-[#E8C97A]/70 bg-black/80 px-2 py-0.5 text-[0.625rem] md:text-[0.6875rem] font-extrabold tracking-[0.14em] text-[#E8C97A]">EM BREVE</span>
      </span>
    </>
  );
}
