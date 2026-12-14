'use client';

// Hook NOVO e isolado: escuta a tabela `alexa_tv_comandos` via Supabase
// Realtime (mesmo mecanismo do "Assistir Junto": PartyRoomClient /
// PartyChat usam supabaseBrowser.channel(...).on('postgres_changes')
// e removem o canal no cleanup — aqui é idêntico).
//
// NÃO mexe no player nem na lógica de reprodução: só avisa quando chega
// um comando novo (callback `onComando`). Quem decide o que fazer
// (navegar até o filme) é o componente AlexaTvListener.
import { useEffect, useRef } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

const IDADE_MAXIMA_MS = 60_000; // ignora comandos antigos (ex: TV ligou depois)

export function useAlexaTvListener({ onComando, ativo = true } = {}) {
  const callbackRef = useRef(onComando);
  const jaProcessados = useRef(new Set());

  useEffect(() => {
    callbackRef.current = onComando;
  }, [onComando]);

  useEffect(() => {
    if (!ativo) return undefined;

    const canal = supabaseBrowser
      .channel('alexa_tv_comandos')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'alexa_tv_comandos' }, (payload) => {
        const comando = payload.new;
        if (!comando || jaProcessados.current.has(comando.id)) return;
        jaProcessados.current.add(comando.id);

        const criado = comando.created_at ? new Date(comando.created_at).getTime() : Date.now();
        if (Date.now() - criado > IDADE_MAXIMA_MS) return;

        try {
          callbackRef.current?.(comando);
        } catch (e) {
          console.error('[AlexaTV] erro ao processar comando', e);
        }
      })
      .subscribe();

    return () => {
      supabaseBrowser.removeChannel(canal);
    };
  }, [ativo]);
}

export default useAlexaTvListener;
