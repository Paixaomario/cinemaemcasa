import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import * as webpush from 'web-push';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Resumo semanal só para o administrador, por notificação (sem serviço de e-mail): novos títulos, horas assistidas,
// erros do player e links quebrados. Chamado pelo pg_cron (domingo). Vai para os aparelhos dos admins com aviso ativo.
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (segredo && req.headers.get('authorization') !== `Bearer ${segredo}`) return NextResponse.json({ erro: 'Não autorizado.' }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const pub = process.env.NEXT_PUBLIC_AVISOS_PUBLICA, priv = process.env.AVISOS_PRIVADA;
  if (!url || !chave || !pub || !priv) return NextResponse.json({ ignorado: 'chaves não configuradas' });
  const db = createClient(url, chave, { auth: { persistSession: false } });
  const desde = new Date(Date.now() - 7 * 86400000).toISOString();
  const cont = async (tabela: string, col: string, extra?: (q: any) => any) => {
    let q: any = db.from(tabela).select('*', { count: 'exact', head: true }).gte(col, desde);
    if (extra) q = extra(q);
    const { count } = await q;
    return count ?? 0;
  };
  const [filmes, series, eps, erros] = await Promise.all([
    cont('cinema', 'created_at', (q) => q.eq('type', 'movie')),
    cont('series', 'created_at'),
    cont('episodios', 'created_at'),
    cont('erros_player', 'criado_em')
  ]);
  const { count: quebrados } = await db.from('saude_links').select('*', { count: 'exact', head: true }).eq('ok', false);
  const { data: prog } = await db.from('user_progress').select('watched_time').gte('last_watched', desde).limit(20000);
  const horas = Math.round(((prog || []).reduce((s: number, p: any) => s + Number(p.watched_time || 0), 0) / 3600) * 10) / 10;

  const { data: admins } = await db.from('profiles').select('id').eq('is_admin', true);
  const { data: subs } = await db.from('push_subscriptions').select('subscription_data').in('user_id', (admins || []).map((a: any) => a.id)).or('active.is.null,active.eq.true');
  webpush.setVapidDetails('mailto:avisos@cinema-em-casa.local', pub, priv);
  const corpo = `Novos: ${filmes} filmes, ${series} séries, ${eps} episódios\nHoras assistidas: ${horas} h\nErros do player: ${erros} · Links quebrados: ${quebrados ?? 0}`;
  let enviados = 0;
  for (const s of subs || []) { try { await webpush.sendNotification(s.subscription_data as any, JSON.stringify({ titulo: 'Resumo da semana (admin)', corpo, url: '/admin', tag: 'resumo-admin' })); enviados++; } catch { /* inválido */ } }
  return NextResponse.json({ enviados, filmes, series, eps, horas, erros, quebrados });
}
