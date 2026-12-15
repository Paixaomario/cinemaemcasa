import { supabaseServer } from './supabase/server';

/** Posição salva (segundos) para retomar; 0 se não houver ou já terminou. */
export async function lerPosicaoSalva(userId: string | undefined | null, contentId: string): Promise<number> {
  if (!userId) return 0;
  const { data } = await supabaseServer
    .from('view_progress')
    .select('last_position,is_finished')
    .eq('user_id', userId)
    .eq('content_id', contentId)
    .maybeSingle();
  if (!data || data.is_finished) return 0;
  return Number(data.last_position) || 0;
}
