import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Roda 1x por dia (cron da Vercel): se entraram filmes nas últimas 24h, envia um
// aviso aos aparelhos cadastrados. Precisa de: NEXT_PUBLIC_VAPID_PUBLIC_KEY,
// VAPID_PRIVATE_KEY e SUPABASE_SERVICE_ROLE_KEY (só no servidor).
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (segredo && req.headers.get('authorization') !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: 'Não autorizado.' }, { status: 401 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servico = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!url || !servico || !pub || !priv) return NextResponse.json({ ignorado: 'chaves não configuradas' });

  const admin = createClient(url, servico, { auth: { persistSession: false } });
  const desde = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: novos } = await admin.from('cinema').select('titulo').gte('created_at', desde).limit(20);
  if (!novos || novos.length === 0) return NextResponse.json({ enviados: 0, motivo: 'sem novidades' });

  webpush.setVapidDetails('mailto:avisos@cinema-em-casa.local', pub, priv);
  const corpo = novos.length === 1 ? `Novo filme: ${novos[0].titulo}` : `${novos.length} filmes novos, entre eles ${novos[0].titulo}`;
  const carga = JSON.stringify({ titulo: 'Cinema em Casa', corpo, url: '/' });

  const { data: subs } = await admin.from('push_subscriptions').select('id,subscription_data').eq('active', true).limit(500);
  let enviados = 0;
  for (const s of subs || []) {
    try {
      await webpush.sendNotification(s.subscription_data as any, carga);
      enviados++;
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await admin.from('push_subscriptions').update({ active: false }).eq('id', s.id);
    }
  }
  return NextResponse.json({ enviados });
}
