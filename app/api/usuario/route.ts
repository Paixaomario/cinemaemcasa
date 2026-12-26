import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { erroDeUsuario, normalizarUsuario } from '@/lib/usuario';

export const dynamic = 'force-dynamic';

// Define/troca o NOME DE USUÁRIO da conta logada (para entrar só com usuário + senha).
export async function POST(req: Request) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, servico = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !servico || !anon) return NextResponse.json({ erro: 'Entre na sua conta primeiro.' }, { status: 401 });
  let usuario = '';
  try { usuario = normalizarUsuario(String((await req.json()).usuario || '')); } catch { return NextResponse.json({ erro: 'Dados inválidos.' }, { status: 400 }); }
  const motivo = erroDeUsuario(usuario);
  if (motivo) return NextResponse.json({ erro: motivo }, { status: 400 });
  const { data: u } = await createClient(url, anon, { auth: { persistSession: false } }).auth.getUser(token);
  if (!u?.user) return NextResponse.json({ erro: 'Sessão expirada. Entre de novo.' }, { status: 401 });
  const admin = createClient(url, servico, { auth: { persistSession: false } });
  const { data: existe } = await admin.from('profiles').select('id').ilike('username', usuario).neq('id', u.user.id).maybeSingle();
  if (existe) return NextResponse.json({ erro: 'Este usuário já existe. Escolha outro.' }, { status: 409 });
  const { error } = await admin.from('profiles').upsert({ id: u.user.id, username: usuario });
  if (error) return NextResponse.json({ erro: 'Este usuário já existe. Escolha outro.' }, { status: 409 });
  return NextResponse.json({ ok: true, usuario });
}
