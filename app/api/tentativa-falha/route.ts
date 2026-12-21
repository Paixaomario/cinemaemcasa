import { NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { createClient } from '@supabase/supabase-js';
import * as webpush from 'web-push';

export const dynamic = 'force-dynamic';

// Chamado quando alguém erra a senha de um e-mail. Com 3 erros em 15 min, o DONO da conta recebe um alerta
// (pop-up nos aparelhos onde está logado + notificação). Nunca revela se o e-mail existe.
export async function POST(req: Request) {
  const resposta = NextResponse.json({ ok: true });
  try {
    const { email } = await req.json();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!email || typeof email !== 'string' || !url || !chave) return resposta;
    const db = createClient(url, chave, { auth: { persistSession: false } });
    const hash = createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
    await db.from('tentativas_login').insert({ email_hash: hash });
    const desde = new Date(Date.now() - 15 * 60_000).toISOString();
    const { count } = await db.from('tentativas_login').select('*', { count: 'exact', head: true }).eq('email_hash', hash).gte('criado_em', desde);
    if ((count ?? 0) < 3) return resposta;
    const { data: uid } = await db.rpc('user_id_por_email', { p_email: email.trim() });
    if (!uid) return resposta;
    const recente = new Date(Date.now() - 30 * 60_000).toISOString();
    const { count: jaAvisou } = await db.from('alertas_conta').select('*', { count: 'exact', head: true }).eq('user_id', uid).gte('criado_em', recente);
    if ((jaAvisou ?? 0) > 0) return resposta;
    await db.from('alertas_conta').insert({ user_id: uid, quantidade: count });
    const pub = process.env.NEXT_PUBLIC_AVISOS_PUBLICA, priv = process.env.AVISOS_PRIVADA;
    if (pub && priv) {
      webpush.setVapidDetails('mailto:avisos@cinema-em-casa.local', pub, priv);
      const { data: subs } = await db.from('push_subscriptions').select('subscription_data').eq('user_id', uid).or('active.is.null,active.eq.true').limit(10);
      for (const s of subs || []) {
        try { await webpush.sendNotification(s.subscription_data as any, JSON.stringify({ titulo: 'Segurança da conta', corpo: `Alguém errou a senha da sua conta ${count} vezes. Foi você?`, url: '/', tag: 'alerta-conta' })); } catch { /* inválido */ }
      }
    }
  } catch { /* o alerta nunca atrapalha o login */ }
  return resposta;
}
