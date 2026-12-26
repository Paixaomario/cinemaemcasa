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
  // AUTO-REPARO: link de servidor direto do Archive (iaNNN.us.archive.org/NN/items/ITEM/ARQ) que quebrou
  // costuma funcionar no endereço estável archive.org/download/ITEM/ARQ. Testa e, se funcionar, troca
  // (guardando a URL antiga em video_url_backup, que permite desfazer).
  const reparados: string[] = [];
  for (const r of resultados.filter((x) => !x.ok).slice(0, 10)) {
    const m = /^https?:\/\/ia\d+\.us\.archive\.org\/\d+\/items\/([^/]+)\/(.+)$/i.exec(r.url);
    if (!m) continue;
    const nova = `https://archive.org/download/${m[1]}/${m[2]}`;
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 6000);
      const chk = await fetch(nova, { method: 'HEAD', signal: ctrl.signal, redirect: 'follow' });
      clearTimeout(t);
      if (chk.status >= 400) continue;
      const tabela = r.chave.startsWith('f') ? 'cinema' : 'episodios';
      const col = r.chave.startsWith('f') ? 'url' : 'arquivo';
      const idCol = r.chave.startsWith('f') ? 'id' : 'id_n';
      const antiga = (r.chave.startsWith('f') ? (filmes || []).find((f: any) => `f${f.id}` === r.chave)?.url : (eps || []).find((e: any) => `e${e.id_n}` === r.chave)?.arquivo) as string | undefined;
      if (!antiga || antiga.includes(',')) continue; // multi-partes: não mexe
      await db.from('video_url_backup').insert({ tabela, ref_id: r.chave.slice(1), url_antiga: antiga, url_nova: nova });
      const { error: eUp } = await db.from(tabela).update({ [col]: nova }).eq(idCol, Number(r.chave.slice(1)));
      if (!eUp) { r.ok = true; r.status = 200; r.url = nova.slice(0, 300); reparados.push(r.chave); }
    } catch { /* tenta de novo na próxima volta */ }
  }
  if (resultados.length) await db.from('saude_links').upsert(resultados);

  // Esconde da Home o que está morto de verdade (falhou 2 verificações seguidas) e traz de volta quando voltar.
  try {
    const mortos = resultados.filter((r) => !r.ok && jaQuebrado.has(r.chave));
    if (mortos.length) {
      await db.from('video_revisao').upsert(
        mortos.map((r) => ({ tipo: r.chave.startsWith('f') ? 'filme' : 'episodio', ref_id: r.chave.slice(1), url: r.url, problema: 'link-morto', detalhe: { status: r.status }, checado_em: r.checado_em })),
        { onConflict: 'tipo,ref_id', ignoreDuplicates: true }
      );
    }
    for (const r of resultados.filter((x) => x.ok)) {
      await db.from('video_revisao').delete().eq('tipo', r.chave.startsWith('f') ? 'filme' : 'episodio').eq('ref_id', r.chave.slice(1)).eq('problema', 'link-morto');
    }
  } catch { /* revisão é extra: nunca derruba a verificação */ }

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
  // Alerta ao admin: muitos links caíram de uma vez (ex.: Archive fora do ar ou item removido em massa).
  try {
    const pub = process.env.NEXT_PUBLIC_AVISOS_PUBLICA, priv = process.env.AVISOS_PRIVADA;
    const caiu = resultados.filter((r) => !r.ok && !jaQuebrado.has(r.chave)).length;
    if (pub && priv && caiu >= 1) {
      webpush.setVapidDetails('mailto:avisos@cinema-em-casa.local', pub, priv);
      const { data: admins } = await db.from('profiles').select('id').eq('is_admin', true);
      const { data: subs } = await db.from('push_subscriptions').select('subscription_data').in('user_id', (admins || []).map((a: any) => a.id)).or('active.is.null,active.eq.true').limit(20);
      for (const s of subs || []) {
        try { await webpush.sendNotification(s.subscription_data as any, JSON.stringify({ titulo: caiu >= 8 ? 'Atenção: vários links caíram' : 'Um vídeo saiu do ar', corpo: caiu >= 8 ? `${caiu} vídeos falharam na última verificação. Veja o Painel de saúde.` : `${caiu} vídeo(s) falharam na última verificação (os que não deu para reparar sozinho). Veja o Painel de saúde.`, url: '/admin/saude', tag: 'saude-links-alerta' })); } catch { /* inválido */ }
      }
    }
  } catch { /* alerta extra */ }
  return NextResponse.json({ reparados, conferidos: resultados.length, quebrados: resultados.filter((r) => !r.ok).length });
}
