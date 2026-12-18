'use client';

import { useEffect } from 'react';
import { perfilIdAtual } from '@/lib/perfilAtivo';
import { supabaseBrowser } from '@/lib/supabase/client';

// Marca como "Assistido" os episódios já concluídos pelo usuário. Faz
// UMA única consulta por página (plano gratuito do Supabase) e só
// altera um atributo no HTML já pronto — a página continua em cache
// (ISR) e igual para todos.
export function MarcadorAssistidos({ ids }: { ids: number[] }) {
  useEffect(() => {
    if (ids.length === 0) return;
    let ativo = true;
    (async () => {
      const { data: u } = await supabaseBrowser.auth.getUser();
      const userId = u.user?.id;
      if (!userId || !ativo) return;
      const { data } = await supabaseBrowser
        .from('user_progress')
        .select('content_id,watched_time,duration')
        .eq('user_id', userId)
        .eq('perfil_id', perfilIdAtual())
        .in('content_id', ids.map((i) => String(-i)));
      if (!ativo) return;
      for (const r of data || []) {
        if (!(Number(r.duration) > 0 && Number(r.watched_time) / Number(r.duration) > 0.95)) continue;
        document
          .querySelector(`[data-episodio="${-Number(r.content_id)}"]`)
          ?.setAttribute('data-assistido', '1');
      }
    })();
    return () => {
      ativo = false;
    };
  }, [ids]);
  return null;
}
