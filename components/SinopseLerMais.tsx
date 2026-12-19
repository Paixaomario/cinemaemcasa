'use client';

import { useState } from 'react';

// Sinopse que mostra poucas linhas e abre inteira com "Ler mais" (só aparece se o texto for longo).
export function SinopseLerMais({ texto, className = '' }: { texto: string; className?: string }) {
  const [aberta, setAberta] = useState(false);
  const longa = texto.length > 220;
  return (
    <div>
      <p className={`${className} ${!aberta && longa ? 'line-clamp-4' : ''}`}>{texto}</p>
      {longa && (
        <button
          type="button"
          onClick={() => setAberta((v) => !v)}
          aria-expanded={aberta}
          className="focusable mt-1 text-[0.875rem] text-gold underline"
        >
          {aberta ? 'Ler menos' : 'Ler mais'}
        </button>
      )}
    </div>
  );
}
