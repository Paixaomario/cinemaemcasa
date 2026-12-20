import { supabaseBrowser } from './supabase/client';
import { perfilIdAtual } from './perfilAtivo';

let promessa: Promise<Set<number>> | null = null;
let perfilDaPromessa = '';

/** Ids de filmes que este perfil já assistiu até o fim (≥90%). UMA consulta por sessão/perfil, compartilhada por todas as capas. */
export function filmesVistos(): Promise<Set<number>> {
  const perfil = perfilIdAtual();
  if (promessa && perfilDaPromessa === perfil) return promessa;
  perfilDaPromessa = perfil;
  promessa = (async () => {
    const ids = new Set<number>();
    try {
      const { data: u } = await supabaseBrowser.auth.getUser();
      if (!u.user) return ids;
      const { data } = await supabaseBrowser
        .from('user_progress')
        .select('content_id,watched_time,duration')
        .eq('user_id', u.user.id)
        .eq('perfil_id', perfil)
        .gt('content_id', 0)
        .limit(1000);
      for (const p of (data || []) as any[]) {
        if (Number(p.duration) > 0 && Number(p.watched_time) / Number(p.duration) >= 0.9) ids.add(Number(p.content_id));
      }
    } catch { /* sem selo */ }
    return ids;
  })();
  return promessa;
}
