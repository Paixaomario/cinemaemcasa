import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import * as webpush from 'web-push';
import { souAdmin } from '@/lib/adminServidor';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Roda 1x por dia (cron da Vercel): se entraram filmes nas últimas 24h, envia um
// aviso aos aparelhos cadastrados. Precisa de: NEXT_PUBLIC_AVISOS_PUBLICA,
// AVISOS_PRIVADA e SUPABASE_SERVICE_ROLE_KEY (só no servidor).
export async function GET(req: Request) {
  // ?teste=1 — só administrador logado: envia o último título cadastrado agora, ignorando a janela de 24 h.
  const teste = new URL(req.url).searchParams.get('teste') === '1';
  const segredo = process.env.CRON_SECRET;
  if (teste) {
    if (!(await souAdmin())) return NextResponse.json({ erro: 'Somente administrador.' }, { status: 403 });
  } else if (segredo && req.headers.get('authorization') !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: 'Não autorizado.' }, { status: 401 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servico = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const pub = process.env.NEXT_PUBLIC_AVISOS_PUBLICA;
  const priv = process.env.AVISOS_PRIVADA;
  if (!url || !servico || !pub || !priv) return NextResponse.json({ ignorado: 'chaves não configuradas' });

  const admin = createClient(url, servico, { auth: { persistSession: false } });
  const desde = new Date(Date.now() - (teste ? 365 : 1) * 24 * 60 * 60 * 1000).toISOString();
  const [{ data: filmes }, { data: series }] = await Promise.all([
    admin.from('cinema').select('id,titulo,poster,banner').eq('type', 'movie').gte('created_at', desde).order('created_at', { ascending: false }).limit(teste ? 1 : 20),
    admin.from('series').select('id_n,titulo,poster,capa').gte('created_at', desde).order('created_at', { ascending: false }).limit(teste ? 1 : 20)
  ]);
  const novos = [
    ...(filmes || []).map((f: any) => ({ titulo: f.titulo, imagem: f.poster || f.banner, url: `/filmes/${f.id}`, tipo: 'filme' })),
    ...(series || []).map((s: any) => ({ titulo: s.titulo, imagem: s.poster || s.capa, url: `/series/${s.id_n}`, tipo: 'série' }))
  ];
  if (novos.length === 0) return NextResponse.json({ enviados: 0, motivo: 'sem novidades' });

  webpush.setVapidDetails('mailto:avisos@cinema-em-casa.local', pub, priv);
  const corpo = novos.length === 1 ? `Novo ${novos[0].tipo}: ${novos[0].titulo}` : `${novos.length} novidades, entre elas ${novos[0].titulo}`;
  // 1 novidade: abre o próprio título; várias: abre a Home. A capa do primeiro vai junto.
  const carga = JSON.stringify({
    titulo: 'Temos novidades',
    corpo,
    url: novos.length === 1 ? novos[0].url : '/',
    imagem: novos[0].imagem || null
  });

  // active nulo conta como ativo (aparelhos cadastrados antes sem esse campo preenchido)
  const { data: subs, error: erroSubs } = await admin.from('push_subscriptions').select('id,subscription_data').or('active.is.null,active.eq.true').limit(500);
  let enviados = 0;
  const falhas: string[] = [];
  for (const s of subs || []) {
    try {
      await webpush.sendNotification(s.subscription_data as any, carga);
      enviados++;
    } catch (e: any) {
      falhas.push(String(e?.statusCode || e?.message || 'erro').slice(0, 60));
      if (e?.statusCode === 404 || e?.statusCode === 410) await admin.from('push_subscriptions').update({ active: false }).eq('id', s.id);
    }
  }
  return NextResponse.json({ enviados, aparelhos: (subs || []).length, falhas: falhas.slice(0, 5), erroBanco: erroSubs?.message ?? null });
}
