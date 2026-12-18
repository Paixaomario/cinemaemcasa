import { supabaseServer } from './supabase/server';

/** true se o usuário logado é administrador (profiles.is_admin). */
export async function souAdmin(): Promise<boolean> {
  const { data } = await supabaseServer.auth.getUser();
  if (!data.user) return false;
  const { data: p } = await supabaseServer.from('profiles').select('is_admin').eq('id', data.user.id).maybeSingle();
  return !!p?.is_admin;
}
