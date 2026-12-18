import { supabaseServer } from './supabase/server';
import { perfilIdServidor } from './perfilServidor';

/** Posição salva (segundos) para retomar; 0 se não houver ou já terminou (>95%). */
export async function lerPosicaoSalva(userId: string | undefined | null, contentId: string): Promise<number> {
  if (!userId) return 0;
  const { data } = await supabaseServer
    .from('user_progress')
    .select('watched_time,duration')
    .eq('user_id', userId)
    .eq('perfil_id', perfilIdServidor())
    .eq('content_id', contentId)
    .maybeSingle();
  if (!data) return 0;
  const t = Number(data.watched_time) || 0;
  const d = Number(data.duration) || 0;
  if (d > 0 && t / d > 0.95) return 0;
  return t;
}
