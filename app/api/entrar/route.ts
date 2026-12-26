import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { erroDeUsuario, normalizarUsuario } from '@/lib/usuario';

export const dynamic = 'force-dynamic';

// Entrar com NOME DE USUÁRIO: descobre o e-mail da conta (só no servidor, nunca devolvido ao navegador),
// confere a senha no Supabase e devolve a sessão para o navegador assumir (setSession).
// Resposta de erro é sempre a mesma (não revela se o usuário existe).
const tentativas = new Map<string, { n: number; ate: number }>();

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const agora = Date.now();
  const t = tentativas.get(ip);
  if (t && t.ate > agora && t.n >= 15) return NextResponse.json({ erro: 'Muitas tentativas. Aguarde alguns minutos.' }, { status: 429 });
  tentativas.set(ip, t && t.ate > agora ? { n: t.n + 1, ate: t.ate } : { n: 1, ate: agora + 10 * 60_000 });

  let usuario = '', senha = '';
  try { const c = await req.json(); usuario = normalizarUsuario(String(c.usuario || '')); senha = String(c.senha || ''); } catch { return NextResponse.json({ erro: 'Dados inválidos.' }, { status: 400 }); }
  const falha = NextResponse.json({ erro: 'Usuário ou senha incorretos.' }, { status: 401 });
  if (erroDeUsuario(usuario) || !senha) return falha;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servico = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !servico || !anon) return NextResponse.json({ erro: 'Entrar por usuário indisponível: falta configurar a chave de servidor.' }, { status: 503 });

  try {
    const admin = createClient(url, servico, { auth: { persistSession: false } });
    const { data: perfil } = await admin.from('profiles').select('id').ilike('username', usuario).maybeSingle();
    if (!perfil?.id) return falha;
    const { data: u } = await admin.auth.admin.getUserById(perfil.id);
    const email = u?.user?.email;
    if (!email) return falha;
    const publico = createClient(url, anon, { auth: { persistSession: false } });
    const { data, error } = await publico.auth.signInWithPassword({ email, password: senha });
    if (error || !data.session) return falha;
    return NextResponse.json({ ok: true, access_token: data.session.access_token, refresh_token: data.session.refresh_token });
  } catch {
    return NextResponse.json({ erro: 'Não foi possível entrar agora. Tente de novo.' }, { status: 500 });
  }
}
