import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { ehEmail, emailInterno, erroDeUsuario, normalizarUsuario } from '@/lib/usuario';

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

  let corpo: { email?: string; usuario?: string; senha?: string; ref?: string; codigo?: string };
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ erro: 'Dados inválidos.' }, { status: 400 });
  }
  const bruto = String(corpo.email || corpo.usuario || '').trim();
  const senha = String(corpo.senha || '');
  // Um campo só: com "@" é e-mail; sem "@" é nome de usuário (a conta recebe um e-mail interno, sem recuperação por e-mail).
  const porEmail = bruto.includes('@');
  const usuario = porEmail ? '' : normalizarUsuario(bruto);
  const email = porEmail ? bruto.toLowerCase() : usuario ? emailInterno(usuario) : '';
  if (porEmail && !ehEmail(email)) {
    return NextResponse.json({ erro: 'Digite um e-mail válido.' }, { status: 400 });
  }
  if (!porEmail) {
    const motivo = erroDeUsuario(usuario);
    if (motivo) return NextResponse.json({ erro: motivo }, { status: 400 });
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

  // Limite guardado no banco (vale para todas as instâncias do servidor): no máximo 10 tentativas por IP a cada 15 minutos.
  try {
    const desde = new Date(Date.now() - 15 * 60_000).toISOString();
    const { count } = await admin.from('tentativas_cadastro').select('id', { count: 'exact', head: true }).eq('ip', ip).gte('quando', desde);
    if ((count ?? 0) >= 10) return NextResponse.json({ erro: 'Muitas tentativas. Aguarde alguns minutos.' }, { status: 429 });
    await admin.from('tentativas_cadastro').insert({ ip });
  } catch { /* o limite em memória acima continua valendo */ }

  // ACESSO SÓ POR CONVITE: sem um código válido (gerado pelo administrador) a conta não é criada.
  // O código é consumido ANTES de criar a conta (atômico) e devolvido se a criação falhar.
  const codigo = String(corpo.codigo || '').slice(0, 40);
  if (codigo.replace(/[^A-Za-z0-9]/g, '').length < 6) {
    return NextResponse.json({ erro: 'Digite o código de convite que você recebeu.' }, { status: 403 });
  }
  const { data: valido, error: erroCodigo } = await admin.rpc('usar_codigo_convite', { p_codigo: codigo });
  if (erroCodigo) return NextResponse.json({ erro: 'Não foi possível conferir o código agora. Tente de novo.' }, { status: 503 });
  if (valido !== true) {
    return NextResponse.json({ erro: 'Código de convite inválido, vencido ou já usado.' }, { status: 403 });
  }
  const devolverCodigo = async () => { await admin.rpc('devolver_codigo_convite', { p_codigo: codigo }).then(() => undefined, () => undefined); };

  if (usuario) {
    const { data: existe } = await admin.from('profiles').select('id').ilike('username', usuario).maybeSingle();
    if (existe) { await devolverCodigo(); return NextResponse.json({ erro: 'Este usuário já existe. Escolha outro.' }, { status: 409 }); }
  }
  const { data: criado, error } = await admin.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true,
    app_metadata: { convite: 'ok' } // a trava do banco só deixa criar conta com este selo (só o servidor consegue colocá-lo)
  });
  if (error) {
    await devolverCodigo();
    const jaExiste = /already|registered|exists/i.test(error.message);
    return NextResponse.json(
      { erro: jaExiste ? (usuario ? 'Este usuário já existe. Escolha outro.' : 'Este e-mail já tem conta. Use "Entrar".') : 'Não foi possível criar a conta.' },
      { status: jaExiste ? 409 : 500 }
    );
  }
  if (usuario && criado?.user?.id) {
    // o perfil é criado pelo gatilho do banco; garante e grava o nome de usuário (índice único impede duplicar)
    const { error: eU } = await admin.from('profiles').upsert({ id: criado.user.id, username: usuario, full_name: usuario });
    if (eU) {
      await admin.auth.admin.deleteUser(criado.user.id).catch(() => undefined);
      await devolverCodigo();
      return NextResponse.json({ erro: 'Este usuário já existe. Escolha outro.' }, { status: 409 });
    }
  }
  // convite rastreado: o código são os 8 primeiros caracteres do id de quem convidou
  const ref = String(corpo.ref || '').toLowerCase();
  if (/^[0-9a-f]{8}$/.test(ref) && criado?.user?.id) {
    try {
      const { data: lista } = await admin.from('profiles').select('id').gte('id', `${ref}-0000-0000-0000-000000000000`).lte('id', `${ref}-ffff-ffff-ffff-ffffffffffff`).limit(2);
      if (lista && lista.length === 1 && lista[0].id !== criado.user.id) {
        await admin.from('convites').insert({ convidante: lista[0].id, convidado: criado.user.id });
      }
    } catch { /* convite é opcional: nunca atrapalha o cadastro */ }
  }
  return NextResponse.json({ ok: true });
}
