import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { ehEmail } from '@/lib/usuario';

export const dynamic = 'force-dynamic';

// Adiciona um e-mail real a uma conta criada só com usuário (recuperação de senha). Pede a senha atual.
const tentativas = new Map<string, { n: number; ate: number }>();

export async function POST(req: Request) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, servico = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !servico || !anon) return NextResponse.json({ erro: 'Entre na sua conta primeiro.' }, { status: 401 });
  let email = '', senha = '';
  try { const c = await req.json(); email = String(c.email || '').trim().toLowerCase(); senha = String(c.senha || ''); }
  catch { return NextResponse.json({ erro: 'Dados inválidos.' }, { status: 400 }); }
  if (!ehEmail(email)) return NextResponse.json({ erro: 'Digite um e-mail válido.' }, { status: 400 });

  const publico = createClient(url, anon, { auth: { persistSession: false } });
  const { data: u } = await publico.auth.getUser(token);
  if (!u?.user || !u.user.email) return NextResponse.json({ erro: 'Sessão expirada. Entre de novo.' }, { status: 401 });

  const agora = Date.now();
  const t = tentativas.get(u.user.id);
  if (t && t.ate > agora && t.n >= 5) return NextResponse.json({ erro: 'Muitas tentativas. Aguarde alguns minutos.' }, { status: 429 });
  tentativas.set(u.user.id, t && t.ate > agora ? { n: t.n + 1, ate: t.ate } : { n: 1, ate: agora + 10 * 60_000 });

  // confirma que é o dono da conta: senha atual
  const { error: eSenha } = await publico.auth.signInWithPassword({ email: u.user.email, password: senha });
  if (eSenha) return NextResponse.json({ erro: 'Senha atual incorreta.' }, { status: 403 });

  const admin = createClient(url, servico, { auth: { persistSession: false } });
  const { error } = await admin.auth.admin.updateUserById(u.user.id, { email, email_confirm: true });
  if (error) {
    const jaExiste = /already|registered|exists/i.test(error.message);
    return NextResponse.json({ erro: jaExiste ? 'Este e-mail já está em uso por outra conta.' : 'Não foi possível salvar o e-mail.' }, { status: jaExiste ? 409 : 500 });
  }
  return NextResponse.json({ ok: true });
}
