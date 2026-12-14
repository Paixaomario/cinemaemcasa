'use client';

import { createContext, useCallback, useContext, useRef, useState } from 'react';

export interface PreviaFoco {
  id: string | number;
  titulo: string;
  imagem: string | null;
  trailer: string | null;
  tmdbId: number | null;
  tipo: 'movie' | 'series' | null;
  descricao?: string | null;
  ano?: number | null;
  duracao?: string | null;
  classificacao?: string | null;
  categoria?: string | null;
  fundo?: string | null;
}

const EstadoContext = createContext<PreviaFoco | null>(null);
const AcaoContext = createContext<(item: PreviaFoco | null) => void>(() => {});

/**
 * PERFORMANCE (TV): antes um único contexto guardava `previa` + a
 * função; toda capa da página (centenas) assinava esse contexto e TODAS
 * re-renderizavam a cada foco — era uma das causas da rolagem de
 * segundos. Agora são dois contextos: a ação (estável, nunca muda) é
 * usada pelas capas; só o banner assina o estado.
 */
export function HeroPreviewProvider({ children }: { children: React.ReactNode }) {
  const [previa, setPrevia] = useState<PreviaFoco | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const definirPrevia = useCallback((item: PreviaFoco | null) => {
    if (timer.current) clearTimeout(timer.current);
    if (item === null) {
      timer.current = setTimeout(() => setPrevia(null), 250);
      return;
    }
    timer.current = setTimeout(() => setPrevia(item), 120);
  }, []);

  return (
    <AcaoContext.Provider value={definirPrevia}>
      <EstadoContext.Provider value={previa}>{children}</EstadoContext.Provider>
    </AcaoContext.Provider>
  );
}

/** Só o banner usa. */
export function useHeroPreview() {
  return { previa: useContext(EstadoContext) };
}

/** Capas usam esta (estável: não causa re-render). */
export function useDefinirPrevia() {
  return useContext(AcaoContext);
}
