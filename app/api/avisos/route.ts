import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import * as webpush from 'web-push';
import { souAdmin } from '@/lib/adminServidor';
import { verificarLentidao } from '@/lib/alertaAdmin';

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
  webpush.setVapidDetails('mailto:avisos@cinema-em-casa.local', pub, priv);
  if (!teste) await verificarLentidao(admin); // alerta ao admin se a abertura estiver lenta (1x por dia)
  // Pedidos atendidos: avisa SÓ quem pediu (coluna avisado criada no MELHORIAS-7.sql; sem ela, ignora).
  let pedidosAvisados = 0;
  if (!teste) {
    const { data: ped, error: erroPed } = await admin.from('pedidos_titulo').select('id,user_id,titulo').eq('status', 'atendido').eq('avisado', false).limit(50);
    if (!erroPed) {
      for (const p of ped || []) {
        const { data: subsU } = await admin.from('push_subscriptions').select('id,subscription_data').eq('user_id', p.user_id).or('active.is.null,active.eq.true').limit(10);
        for (const sU of subsU || []) {
          try {
            await webpush.sendNotification(sU.subscription_data as any, JSON.stringify({ titulo: 'Seu pedido chegou!', corpo: `“${p.titulo}” já está disponível no Cinema em Casa.`, url: '/busca?q=' + encodeURIComponent(p.titulo), imagem: null, tag: 'pedido-' + p.id }));
            pedidosAvisados++;
          } catch { /* aparelho inválido: o envio geral desativa */ }
        }
        await admin.from('pedidos_titulo').update({ avisado: true }).eq('id', p.id);
      }
    }
  }
  // Episódio novo: avisa só quem já assistiu algum episódio daquela série (uma vez por episódio mais novo).
  let episodiosAvisados = 0;
  if (!teste) {
    try {
      const corte = new Date(Date.now() - 24 * 3600_000).toISOString();
      const { data: epsNovos } = await admin.from('episodios').select('id_n,temporada_id').gte('created_at', corte).limit(300);
      const tempIds = Array.from(new Set((epsNovos || []).map((e: any) => e.temporada_id).filter(Boolean)));
      if (tempIds.length) {
        const { data: temps } = await admin.from('temporadas').select('id_n,serie_id').in('id_n', tempIds as number[]);
        const porSerie = new Map<number, number>();
        for (const e of epsNovos || []) {
          const sid = (temps || []).find((t: any) => t.id_n === (e as any).temporada_id)?.serie_id;
          if (sid) porSerie.set(sid, Math.max(porSerie.get(sid) || 0, (e as any).id_n));
        }
        for (const [sid, maxEp] of Array.from(porSerie.entries()).slice(0, 5)) {
          const chave = `ep${sid}-${maxEp}`;
          const { data: ja, error: eTab } = await admin.from('avisos_enviados').select('chave').eq('chave', chave).maybeSingle();
          if (eTab || ja) continue;
          const { data: serie } = await admin.from('series').select('titulo,descricao,capa,banner,poster,created_at').eq('id_n', sid).maybeSingle();
          if (!serie || Date.now() - new Date((serie as any).created_at || 0).getTime() < 24 * 3600_000) { await admin.from('avisos_enviados').upsert({ chave }); continue; } // série nova já sai como título novo
          const { data: ts } = await admin.from('temporadas').select('id_n').eq('serie_id', sid);
          const { data: todosEps } = await admin.from('episodios').select('id_n').in('temporada_id', (ts || []).map((t: any) => t.id_n)).limit(2000);
          const { data: quem } = await admin.from('user_progress').select('user_id').in('content_id', (todosEps || []).map((e: any) => String(-e.id_n))).limit(500);
          const usuarios = Array.from(new Set((quem || []).map((q: any) => q.user_id)));
          if (usuarios.length) {
            const { data: subsS } = await admin.from('push_subscriptions').select('subscription_data').in('user_id', usuarios).or('active.is.null,active.eq.true').limit(100);
            const sinopse = String((serie as any).descricao || '').replace(/\s+/g, ' ').trim();
            const carga = JSON.stringify({ titulo: `Episódio novo: ${(serie as any).titulo}`, corpo: sinopse.length > 200 ? sinopse.slice(0, 197) + '…' : sinopse || 'Tem episódio novo para você continuar.', url: `/series/${sid}`, imagem: (serie as any).banner || (serie as any).capa || (serie as any).poster || null, tag: chave });
            for (const sS of subsS || []) { try { await webpush.sendNotification(sS.subscription_data as any, carga); episodiosAvisados++; } catch { /* aparelho inválido */ } }
          }
          await admin.from('avisos_enviados').upsert({ chave });
        }
      }
    } catch { /* aviso de episódio é extra: nunca derruba o envio principal */ }
  }
  const modo = new URL(req.url).searchParams.get('modo'); // 'semana' = resumo dos últimos 7 dias
  const semana = modo === 'semana';
  const umSo = teste && !semana;
  const dias = umSo ? 365 : 7;
  const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();
  const [{ data: filmes }, { data: series }] = await Promise.all([
    admin.from('cinema').select('id,titulo,poster,banner,description,created_at,category').eq('type', 'movie').gte('created_at', desde).order('created_at', { ascending: false }).limit(umSo ? 1 : 30),
    admin.from('series').select('id_n,titulo,poster,capa,descricao,created_at').gte('created_at', desde).order('created_at', { ascending: false }).limit(umSo ? 1 : 30)
  ]);
  let novos = [
    ...(filmes || []).map((f: any) => ({ chave: `f${f.id}`, quando: f.created_at, titulo: f.titulo, imagem: f.banner || f.poster, sinopse: f.description, url: `/filmes/${f.id}`, tipo: 'filme', categoria: String(f.category || '') })),
    ...(series || []).map((s: any) => ({ chave: `s${s.id_n}`, quando: s.created_at, titulo: s.titulo, imagem: s.capa || s.poster, sinopse: s.descricao, url: `/series/${s.id_n}`, tipo: 'série', categoria: '' }))
  ].sort((a, b) => String(b.quando).localeCompare(String(a.quando)));

  // Modo normal: cada título é avisado UMA vez (tabela avisos_enviados), então pode rodar várias vezes ao dia.
  // Sem a tabela (SQL ainda não rodado), cai para a janela de 24 h como antes.
  let marcar = false;
  if (!teste && !semana) {
    const { data: ja, error: erroTab } = await admin.from('avisos_enviados').select('chave').in('chave', novos.map((n) => n.chave).slice(0, 200));
    if (erroTab) {
      const corte = Date.now() - 24 * 60 * 60 * 1000;
      novos = novos.filter((n) => new Date(n.quando).getTime() >= corte);
    } else {
      const feitos = new Set((ja || []).map((r: any) => r.chave));
      novos = novos.filter((n) => !feitos.has(n.chave));
      marcar = true;
    }
  }
  if (novos.length === 0) return NextResponse.json({ enviados: 0, pedidosAvisados, episodiosAvisados, motivo: 'sem novidades' });

  webpush.setVapidDetails('mailto:avisos@cinema-em-casa.local', pub, priv);
  const resumo = (t?: string | null) => {
    const x = String(t || '').replace(/\s+/g, ' ').trim();
    return x.length > 210 ? x.slice(0, 207).replace(/\s+\S*$/, '') + '…' : x;
  };
  // Cada título vira um aviso próprio com CAPA e SINOPSE (≈3 linhas): dá para ver a novidade sem abrir o app.
  // Até 3 por rodada; o que sobrar vai na próxima (só os enviados são marcados como avisados).
  const enviar = semana ? [] : novos.slice(0, 3);
  const cargas = semana
    ? [{
        titulo: 'Novidades da semana',
        corpo: `${novos.length} novidades nos últimos 7 dias:\n` + novos.slice(0, 5).map((n) => `• ${n.titulo}`).join('\n') + (novos.length > 5 ? '\n e mais…' : ''),
        url: '/', imagem: novos[0].imagem || null, tag: 'semana'
      }]
    : enviar.map((n) => ({
        titulo: `Novo ${n.tipo}: ${n.titulo}`,
        corpo: resumo(n.sinopse) || 'Já está disponível no Cinema em Casa.',
        url: n.url, imagem: n.imagem || null, tag: n.chave
      }));

  // active nulo conta como ativo (aparelhos cadastrados antes sem esse campo preenchido)
  const { data: subs0, error: erroSubs } = await admin.from('push_subscriptions').select('id,user_id,subscription_data').or('active.is.null,active.eq.true').limit(500);
  let subs = subs0 || [];

  // AVISOS INTELIGENTES. Quem assistiu algo nos últimos 60 dias só recebe títulos do GÊNERO que já assiste
  // (quem não tem histórico recebe tudo). No resumo semanal, só quem ficou 7+ dias sem assistir.
  // Qualquer falha aqui cai no comportamento antigo (avisar todos).
  let publico: (Set<string> | null)[] = enviar.map(() => null);
  let ativos60: Set<string> | null = null;
  try {
    const userIds = Array.from(new Set(subs.map((x: any) => x.user_id).filter(Boolean)));
    if (userIds.length && !teste) {
      const [{ data: a60 }, { data: a7 }] = await Promise.all([
        admin.from('user_progress').select('user_id').in('user_id', userIds).gte('last_watched', new Date(Date.now() - 60 * 86400000).toISOString()).limit(5000),
        semana ? admin.from('user_progress').select('user_id').in('user_id', userIds).gte('last_watched', new Date(Date.now() - 7 * 86400000).toISOString()).limit(5000) : Promise.resolve({ data: [] as any[] })
      ]);
      ativos60 = new Set((a60 || []).map((r: any) => String(r.user_id)));
      if (semana) {
        const ativos7 = new Set((a7 || []).map((r: any) => String(r.user_id)));
        subs = subs.filter((x: any) => !ativos7.has(String(x.user_id)));
      } else {
        publico = await Promise.all(enviar.map(async (n) => {
          const token = n.categoria.split(/[,/|]/)[0].replace(/[%,()]/g, ' ').trim();
          if (!token) return null;
          const { data: ids } = await admin.from('cinema').select('id').eq('type', 'movie').ilike('category', `%${token}%`).limit(400);
          if (!ids?.length) return null;
          const { data: quem } = await admin.from('user_progress').select('user_id').in('content_id', ids.map((i: any) => String(i.id))).gte('last_watched', new Date(Date.now() - 60 * 86400000).toISOString()).limit(2000);
          return new Set((quem || []).map((q: any) => String(q.user_id)));
        }));
      }
    }
  } catch { publico = enviar.map(() => null); ativos60 = null; }
  let enviados = 0;
  let tentados = 0;
  const falhas: string[] = [];
  for (const s of subs) {
    try {
      const uid = String((s as any).user_id);
      const lista = semana ? cargas : cargas.filter((_, i) => !publico[i] || !ativos60 || !ativos60.has(uid) || publico[i]!.has(uid));
      if (lista.length) tentados++;
      for (const c of lista) await webpush.sendNotification(s.subscription_data as any, JSON.stringify(c));
      if (lista.length) enviados++;
    } catch (e: any) {
      falhas.push(String(e?.statusCode || e?.message || 'erro').slice(0, 60));
      if (e?.statusCode === 404 || e?.statusCode === 410) await admin.from('push_subscriptions').update({ active: false }).eq('id', s.id);
    }
  }
  if (marcar && (enviados > 0 || tentados === 0)) await admin.from('avisos_enviados').upsert(enviar.map((n) => ({ chave: n.chave })));
  return NextResponse.json({ pedidosAvisados, episodiosAvisados, enviados, aparelhos: subs.length, falhas: falhas.slice(0, 5), erroBanco: erroSubs?.message ?? null });
}
