import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { supabaseServer } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

// Login da TV pelo celular: o celular (já logado) autoriza o código mostrado
// na TV. O servidor gera um link de acesso de uso único para a MESMA conta e o
// guarda junto do código; a TV o resgata e cria a própria sessão, independente
// da do celular. Precisa de SUPABASE_SERVICE_ROLE_KEY (só no servidor).
export async function POST(req: Request) {
  const { data } = await supabaseServer.auth.getUser();
  const email = data.user?.email;
  if (!email) return NextResponse.json({ erro: 'Entre na sua conta primeiro.' }, { status: 401 });

  let codigo = '';
  try {
    codigo = String((await req.json()).codigo || '').trim().toUpperCase();
  } catch {
    // vazio
  }
  if (!/^[A-Z0-9]{8}$/.test(codigo)) return NextResponse.json({ erro: 'Código inválido.' }, { status: 400 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) {
    return NextResponse.json({ erro: 'Indisponível: falta configurar SUPABASE_SERVICE_ROLE_KEY na Vercel.' }, { status: 503 });
  }
  const admin = createClient(url, chave, { auth: { persistSession: false } });
  const { data: link, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  const hash = link?.properties?.hashed_token;
  if (error || !hash) return NextResponse.json({ erro: 'Não foi possível autorizar a TV: ' + (error?.message || 'sem token') }, { status: 500 });

  const { data: ok, error: e2 } = await admin
    .from('vinculos_tv')
    .update({ token_hash: hash })
    .eq('codigo', codigo)
    .is('token_hash', null)
    .gt('criado_em', new Date(Date.now() - 10 * 60_000).toISOString())
    .select('codigo');
  if (e2 || !ok || ok.length === 0) {
    return NextResponse.json({ erro: 'Código não encontrado ou expirado. Gere outro na TV.' }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
