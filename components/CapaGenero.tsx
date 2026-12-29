'use client';

import { useState } from 'react';

// Capa do card de gênero: se a imagem não abrir (acontece com o TMDB), tenta a próxima reserva; sem nenhuma, fica o degradê.
export function CapaGenero({ capas }: { capas: string[] }) {
  const [i, setI] = useState(0);
  if (i >= capas.length) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={capas[i]} alt="" loading="lazy" decoding="async" onError={() => setI((n) => n + 1)} className="absolute inset-0 w-full h-full object-cover" />
  );
}
