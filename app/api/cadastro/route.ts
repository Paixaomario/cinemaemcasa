import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

// Cadastro SEM confirmação de e-mail: cria a conta já confirmada
// (precisa de SUPABASE_SERVICE_ROLE_KEY nas variáveis da Vercel — a
// chave fica só no servidor, nunca no navegador). Depois o próprio
// navegador faz o login normal.
const tentativas = new Map<string, { n: number; ate: number }>();

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const agora = Date.now();
  const t = tentativas.get(ip);
  if (t && t.ate > agora && t.n >= 6) {
    return NextResponse.json({ erro: 'Muitas tentativas. Aguarde alguns minutos.' }, { status: 429 });
  }
  tentativas.set(ip, t && t.ate > agora ? { n: t.n + 1, ate: t.ate } : { n: 1, ate: agora + 10 * 60_000 });

  let corpo: { email?: string; senha?: string };
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ erro: 'Dados inválidos.' }, { status: 400 });
  }
  const email = String(corpo.email || '').trim().toLowerCase();
  const senha = String(corpo.senha || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ erro: 'Digite um e-mail válido.' }, { status: 400 });
  }
  if (senha.length < 6) {
    return NextResponse.json({ erro: 'A senha precisa ter pelo menos 6 caracteres.' }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) {
    return NextResponse.json(
      { erro: 'Cadastro indisponível: falta configurar SUPABASE_SERVICE_ROLE_KEY na Vercel.' },
      { status: 503 }
    );
  }

  const admin = createClient(url, chave, { auth: { persistSession: false } });
  const { error } = await admin.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true
  });
  if (error) {
    const jaExiste = /already|registered|exists/i.test(error.message);
    return NextResponse.json(
      { erro: jaExiste ? 'Este e-mail já tem conta. Use "Entrar".' : 'Não foi possível criar a conta.' },
      { status: jaExiste ? 409 : 500 }
    );
  }
  return NextResponse.json({ ok: true });
}
