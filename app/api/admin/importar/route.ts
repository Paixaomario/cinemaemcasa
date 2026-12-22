import { NextResponse } from 'next/server';
import { souAdmin } from '@/lib/adminServidor';
import { supabaseServer } from '@/lib/supabase/server';
import { tmdbFetch } from '@/lib/tmdb';
import { validarVideo, DICA_CONVERSAO } from '@/lib/validarVideo';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const IMG = 'https://image.tmdb.org/t/p/';

// Importação em lote de FILMES. Cada linha: titulo;ano;url_do_video[;tmdb_id]
// Completa capa, sinopse, duração, gênero e nota pelo TMDB. Só administradores.
// "aplicar": false = só mostra o que seria cadastrado (nada é gravado).
export async function POST(req: Request) {
  if (!(await souAdmin())) return NextResponse.json({ erro: 'Acesso negado.' }, { status: 403 });
  const { texto, aplicar, forcar } = (await req.json()) as { texto: string; aplicar: boolean; forcar?: boolean };
  const linhas = String(texto || '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 25);

  const { data: ultimo } = await supabaseServer.from('cinema').select('id').order('id', { ascending: false }).limit(1);
  let proximoId = Number(ultimo?.[0]?.id || 0) + 1;

  const saida: { linha: string; status: string; titulo?: string }[] = [];
  for (const linha of linhas) {
    let [tituloBruto, anoBruto, url, tmdbBruto] = linha.split(';').map((x) => x?.trim());
    // Linha só com o link do Archive: título e ano saem do nome do arquivo (ex.: Conduzindo.Miss.Daisy.1989.mp4).
    if (tituloBruto && /^https?:\/\//i.test(tituloBruto) && !url) {
      url = tituloBruto;
      const arq = decodeURIComponent(url.split('?')[0].split('/').pop() || '').replace(/\.[a-z0-9]{2,4}$/i, '');
      const limpo = arq.replace(/[._]+/g, ' ').replace(/\b(1080p|720p|480p|bluray|brrip|webrip|web-dl|dublado|legendado|x264|h264|hdtv)\b.*$/i, '').trim();
      const m = limpo.match(/^(.*?)[\s(\[-]*((?:19|20)\d{2})[\s)\]]*$/);
      tituloBruto = (m ? m[1] : limpo).trim();
      anoBruto = m ? m[2] : '';
    }
    if (!tituloBruto || !url) {
      saida.push({ linha, status: 'Linha inválida (use titulo;ano;url;tmdb_id).' });
      continue;
    }
    // Confere o arquivo ANTES de cadastrar: evita tela preta (HEVC, 10-bit, link morto...).
    const vv = await validarVideo(url);
    if (!vv.ok && !forcar) {
      if (aplicar) {
        await supabaseServer.from('video_revisao').upsert({ tipo: 'filme', ref_id: `novo:${tituloBruto}`, url, problema: vv.fatal.join(','), detalhe: { video: vv.video, audio: vv.audio, origem: 'importacao' }, checado_em: new Date().toISOString() }, { onConflict: 'tipo,ref_id' });
      }
      saida.push({ linha, titulo: tituloBruto, status: `NÃO cadastrado — arquivo com problema (${vv.fatal.join(', ')}${vv.video ? `; vídeo ${vv.video}, áudio ${vv.audio || '?'}` : ''}). ${DICA_CONVERSAO}` });
      continue;
    }
    let tmdbId = Number(tmdbBruto) || null;
    if (!tmdbId) {
      const q = `/search/movie?language=pt-BR&query=${encodeURIComponent(tituloBruto)}${anoBruto ? `&year=${encodeURIComponent(anoBruto)}` : ''}`;
      const r = await tmdbFetch(q);
      tmdbId = r?.results?.[0]?.id || null;
    }
    const det = tmdbId ? await tmdbFetch(`/movie/${tmdbId}?language=pt-BR`) : null;
    if (tmdbId) {
      const { data: ja } = await supabaseServer.from('cinema').select('id').eq('tmdb_id', tmdbId).limit(1);
      if (ja && ja.length) {
        saida.push({ linha, titulo: det?.title || tituloBruto, status: `Já existe no catálogo (id ${ja[0].id}).` });
        continue;
      }
    }
    const registro = {
      id: proximoId,
      titulo: det?.title || tituloBruto,
      description: det?.overview || null,
      tmdb_id: tmdbId,
      url,
      year: det?.release_date ? Number(det.release_date.slice(0, 4)) : Number(anoBruto) || null,
      rating: det?.vote_average ? Math.round(det.vote_average * 10) / 10 : 0,
      duration: det?.runtime ? `${Math.floor(det.runtime / 60)}h ${det.runtime % 60}m` : null,
      duration_seconds: det?.runtime ? det.runtime * 60 : 0,
      category: (det?.genres || []).map((g: { name: string }) => g.name).join(', ') || null,
      genre: (det?.genres || [])[0]?.name || null,
      type: 'movie',
      poster: det?.poster_path ? `${IMG}w500${det.poster_path}` : null,
      banner: det?.backdrop_path ? `${IMG}w1280${det.backdrop_path}` : null,
      backdrop: det?.backdrop_path ? `${IMG}original${det.backdrop_path}` : null
    };
    if (!aplicar) {
      saida.push({ linha, titulo: registro.titulo, status: tmdbId ? 'Pronto para cadastrar.' : 'Sem dados do TMDB (será cadastrado só com título e link).' });
      continue;
    }
    const { error } = await supabaseServer.from('cinema').insert(registro);
    if (error) {
      saida.push({ linha, titulo: registro.titulo, status: `Erro: ${error.message}` });
    } else {
      proximoId++;
      saida.push({ linha, titulo: registro.titulo, status: 'Cadastrado.' });
    }
  }
  return NextResponse.json({ saida });
}
