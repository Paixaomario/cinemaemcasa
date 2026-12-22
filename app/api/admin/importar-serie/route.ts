import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { souAdmin } from '@/lib/adminServidor';
import { tmdbFetch } from '@/lib/tmdb';
import { validarVideo, DICA_CONVERSAO } from '@/lib/validarVideo';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const IMG = 'https://image.tmdb.org/t/p/';

// Cadastro de SÉRIE por links: uma linha por episódio (só a URL do Archive). Temporada e episódio saem do
// nome do arquivo (S01E02, 1x02, T01E02); sem isso, a ordem das linhas vira o número do episódio da temporada 1.
// Título, capa, sinopse e nomes dos episódios vêm do TMDB. "aplicar: false" = só confere, nada é gravado.
export async function POST(req: Request) {
  if (!(await souAdmin())) return NextResponse.json({ erro: 'Acesso negado.' }, { status: 403 });
  const { serie, ano, tmdbId: tmdbIn, links, aplicar } = (await req.json()) as { serie: string; ano?: string; tmdbId?: string; links: string; aplicar: boolean };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) return NextResponse.json({ erro: 'SUPABASE_SERVICE_ROLE_KEY não configurada na Vercel.' }, { status: 500 });
  if (!serie?.trim()) return NextResponse.json({ erro: 'Informe o nome da série.' }, { status: 400 });
  const db = createClient(url, chave, { auth: { persistSession: false } });

  const urls = String(links || '').split('\n').map((l) => l.trim()).filter((l) => /^https?:\/\//i.test(l)).slice(0, 80);
  if (urls.length === 0) return NextResponse.json({ erro: 'Cole ao menos um link (um por linha).' }, { status: 400 });

  // temporada/episódio a partir do nome do arquivo
  const eps = urls.map((u, i) => {
    const arq = decodeURIComponent(u.split('?')[0].split('/').pop() || '');
    const m = arq.match(/[sSTt](\d{1,2})[ ._-]?[eE](\d{1,3})/) || arq.match(/(\d{1,2})x(\d{2,3})/);
    return { url: u, temporada: m ? Number(m[1]) : 1, episodio: m ? Number(m[2]) : i + 1, arquivo: arq };
  });

  let tmdbId = Number(tmdbIn) || null;
  if (!tmdbId) {
    const r = await tmdbFetch(`/search/tv?language=pt-BR&query=${encodeURIComponent(serie)}${ano ? `&first_air_date_year=${encodeURIComponent(ano)}` : ''}`);
    tmdbId = r?.results?.[0]?.id || null;
  }
  const det = tmdbId ? await tmdbFetch(`/tv/${tmdbId}?language=pt-BR`) : null;

  const { data: existente } = tmdbId ? await db.from('series').select('id_n,titulo').eq('tmdb_id', tmdbId).limit(1) : { data: null };
  const resumo = { serie: det?.name || serie, tmdbId, jaExiste: !!existente?.length, episodios: eps.length, temporadas: Array.from(new Set(eps.map((e) => e.temporada))).sort((a, b) => a - b) };
  if (!aplicar) return NextResponse.json({ ok: true, aplicado: false, resumo, previa: eps.slice(0, 12).map((e) => `T${e.temporada} E${e.episodio} ← ${e.arquivo}`) });

  // Confere o 1º episódio de cada temporada (amostra, para caber no tempo da função) antes de gravar.
  const amostra = resumo.temporadas.map((t) => eps.find((e) => e.temporada === t)!).filter(Boolean);
  const checks = await Promise.all(amostra.map(async (e) => ({ e, v: await validarVideo(e.url) })));
  const ruins = checks.filter((c) => !c.v.ok);
  if (ruins.length) {
    return NextResponse.json({ ok: false, aplicado: false, resumo, erro: `Arquivo com problema (${ruins.map((c) => `T${c.e.temporada}E${c.e.episodio}: ${c.v.fatal.join(', ')}`).join(' | ')}). Nada foi cadastrado. ${DICA_CONVERSAO}` });
  }

  let serieId = existente?.[0]?.id_n as number | undefined;
  if (!serieId) {
    const { data: nova, error } = await db.from('series').insert({
      titulo: det?.name || serie,
      descricao: det?.overview || null,
      ano: det?.first_air_date ? Number(det.first_air_date.slice(0, 4)) : Number(ano) || null,
      tmdb_id: tmdbId,
      capa: det?.poster_path ? `${IMG}w500${det.poster_path}` : null,
      poster: det?.poster_path ? `${IMG}w500${det.poster_path}` : null,
      banner: det?.backdrop_path ? `${IMG}w1280${det.backdrop_path}` : null,
      genero: (det?.genres || []).map((g: { name: string }) => g.name).join(', ') || null,
      rating: det?.vote_average ? Math.round(det.vote_average * 10) / 10 : null,
      tmdb_runtime: det?.episode_run_time?.[0] ? String(det.episode_run_time[0]) : null
    }).select('id_n').single();
    if (error || !nova) return NextResponse.json({ erro: `Não criou a série: ${error?.message}` }, { status: 500 });
    serieId = nova.id_n;
  }

  const log: string[] = [];
  let gravados = 0;
  for (const nTemp of resumo.temporadas) {
    let { data: temp } = await db.from('temporadas').select('id_n').eq('serie_id', serieId).eq('numero_temporada', nTemp).maybeSingle();
    if (!temp) {
      const ins = await db.from('temporadas').insert({ serie_id: serieId, numero_temporada: nTemp, titulo: `Temporada ${nTemp}`, capa: det?.poster_path ? `${IMG}w500${det.poster_path}` : null, banner: det?.backdrop_path ? `${IMG}w1280${det.backdrop_path}` : null }).select('id_n').single();
      if (ins.error || !ins.data) { log.push(`T${nTemp}: erro ${ins.error?.message}`); continue; }
      temp = ins.data;
    }
    const detTemp = tmdbId ? await tmdbFetch(`/tv/${tmdbId}/season/${nTemp}?language=pt-BR`) : null;
    const { data: jaTem } = await db.from('episodios').select('numero_episodio').eq('temporada_id', temp.id_n);
    const existentes = new Set((jaTem || []).map((e: any) => Number(e.numero_episodio)));
    for (const e of eps.filter((x) => x.temporada === nTemp)) {
      if (existentes.has(e.episodio)) { log.push(`T${nTemp}E${e.episodio}: já existia (pulado)`); continue; }
      const t = (detTemp?.episodes || []).find((x: any) => x.episode_number === e.episodio);
      const { error } = await db.from('episodios').insert({
        temporada_id: temp.id_n,
        numero_episodio: e.episodio,
        titulo: t?.name || `Episódio ${e.episodio}`,
        descricao: t?.overview || null,
        duracao: t?.runtime ? `${t.runtime} min` : null,
        arquivo: e.url,
        imagem_342: t?.still_path ? `${IMG}w342${t.still_path}` : null,
        imagem_500: t?.still_path ? `${IMG}w500${t.still_path}` : null,
        banner: t?.still_path ? `${IMG}w780${t.still_path}` : null
      });
      if (error) log.push(`T${nTemp}E${e.episodio}: erro ${error.message}`); else gravados++;
    }
  }
  return NextResponse.json({ ok: true, aplicado: true, resumo, gravados, log });
}
