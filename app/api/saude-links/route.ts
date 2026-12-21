import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import * as webpush from 'web-push';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Chamado pelo agendamento do Supabase (pg_cron). Confere 40 links por chamada, começando pelos
// nunca verificados / menos recentes, e grava em saude_links. Não baixa vídeo: só HEAD.
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (segredo && req.headers.get('authorization') !== `Bearer ${segredo}`) return NextResponse.json({ erro: 'Não autorizado.' }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) return NextResponse.json({ ignorado: 'chaves não configuradas' });
  const db = createClient(url, chave, { auth: { persistSession: false } });

  const [{ data: filmes }, { data: eps }, { data: feitos }] = await Promise.all([
    db.from('cinema').select('id,titulo,url').eq('type', 'movie').not('url', 'is', null).limit(5000),
    db.from('episodios').select('id_n,titulo,arquivo').not('arquivo', 'is', null).limit(5000),
    db.from('saude_links').select('chave,checado_em,ok').limit(10000)
  ]);
  const quando = new Map<string, string>((feitos || []).map((f: any) => [f.chave, f.checado_em]));
  const jaQuebrado = new Set((feitos || []).filter((f: any) => f.ok === false).map((f: any) => f.chave));
  const todos = [
    ...(filmes || []).map((f: any) => ({ chave: `f${f.id}`, titulo: f.titulo as string, url: f.url as string })),
    ...(eps || []).map((e: any) => ({ chave: `e${e.id_n}`, titulo: `Episódio: ${e.titulo || e.id_n}`, url: e.arquivo as string }))
  ].filter((x) => /^https?:\/\//i.test(x.url || ''));
  todos.sort((a, b) => (quando.get(a.chave) || '').localeCompare(quando.get(b.chave) || ''));
  const fila = todos.slice(0, 40);

  const resultados: any[] = [];
  const trabalhador = async () => {
    while (fila.length) {
      const it = fila.shift()!;
      let ok = false, status = 0;
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 6000);
        const alvo = it.url.replace(/^http:/, 'https:');
        let r = await fetch(alvo, { method: 'HEAD', signal: ctrl.signal, redirect: 'follow' });
        if (r.status === 405 || r.status === 403) r = await fetch(alvo, { headers: { Range: 'bytes=0-0' }, signal: ctrl.signal });
        clearTimeout(t);
        status = r.status; ok = r.status < 400;
      } catch { /* fora do ar */ }
      resultados.push({ chave: it.chave, titulo: it.titulo, url: it.url.slice(0, 300), ok, status, checado_em: new Date().toISOString() });
    }
  };
  await Promise.all([trabalhador(), trabalhador(), trabalhador(), trabalhador(), trabalhador()]);
  if (resultados.length) await db.from('saude_links').upsert(resultados);

  // Filme que ACABOU de quebrar: avisa quem tinha na lista que ele está indisponível por ora (uma vez).
  try {
    const pub = process.env.NEXT_PUBLIC_AVISOS_PUBLICA, priv = process.env.AVISOS_PRIVADA;
    const novos = resultados.filter((r) => !r.ok && r.chave.startsWith('f') && !jaQuebrado.has(r.chave)).slice(0, 5);
    if (pub && priv && novos.length) {
      webpush.setVapidDetails('mailto:avisos@cinema-em-casa.local', pub, priv);
      for (const n of novos) {
        const { data: lista } = await db.from('lista_perfil').select('user_id').eq('content_id', Number(n.chave.slice(1))).neq('content_type', 'series').limit(200);
        const donos = Array.from(new Set((lista || []).map((l: any) => l.user_id)));
        if (!donos.length) continue;
        const { data: subs } = await db.from('push_subscriptions').select('subscription_data').in('user_id', donos).or('active.is.null,active.eq.true').limit(100);
        for (const s of subs || []) {
          try { await webpush.sendNotification(s.subscription_data as any, JSON.stringify({ titulo: 'Título indisponível por enquanto', corpo: `“${n.titulo}”, da sua lista, está fora do ar. Já estamos corrigindo.`, url: '/minha-lista', tag: 'quebrado-' + n.chave })); } catch { /* inválido */ }
        }
      }
    }
  } catch { /* aviso extra: nunca derruba a verificação */ }
  return NextResponse.json({ conferidos: resultados.length, quebrados: resultados.filter((r) => !r.ok).length });
}
