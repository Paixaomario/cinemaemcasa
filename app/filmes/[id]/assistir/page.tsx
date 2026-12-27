import { InfoNaPausa } from '@/components/InfoNaPausa';
import { AjudaPlayer } from '@/components/AjudaPlayer';
import { corrigirUrlArchive, listaParaPlayer } from '@/lib/faixas';
import { supabasePublic, supabaseServer } from '@/lib/supabase/server';
import { Player } from '@/components/Player';
import { lerPosicaoSalva } from '@/lib/progresso';
import { escolherFonte } from '@/lib/versaoLeve';
import type { Cinema } from '@/lib/types';
import { notFound } from 'next/navigation';

async function getFilme(id: string): Promise<Cinema | null> {
  const { data } = await supabasePublic.from('cinema').select('*').eq('id', id).maybeSingle();
  return data;
}

// Página de EXIBIÇÃO — só o player em tela cheia, sem rolagem vertical,
// separada da página de detalhes (informações ficam em /filmes/[id]).
// Botão Sair volta para a listagem de Filmes.
export default async function AssistirFilmePage({ params, searchParams }: { params: { id: string }; searchParams: { fila?: string; t?: string } }) {
  const filme = await getFilme(params.id);
  if (!filme) notFound();

  // Sem o usuário o player não salvava o progresso — era por isso que
  // "Continuar assistindo" nunca aparecia.
  const { data: usuario } = await supabaseServer.auth.getUser();

  const startAt = searchParams.t !== undefined && Number.isFinite(Number(searchParams.t)) ? Number(searchParams.t) : await lerPosicaoSalva(usuario.user?.id, String(filme.id));

  // Maratona de coleção: ?fila=id2,id3,... (só números; o primeiro é o próximo filme)
  const fila = (searchParams.fila || '').split(',').filter((x) => /^\d+$/.test(x)).slice(0, 30);
  let proximoHref: string | null = null;
  let proximoSrc: string | null = null;
  let proximos: { titulo: string; href: string }[] = [];
  if (fila.length) {
    const [prox, ...resto] = fila;
    proximoHref = `/filmes/${prox}/assistir${resto.length ? `?fila=${resto.join(',')}` : ''}`;
    const { data: p } = await supabasePublic.from('cinema').select('url').eq('id', prox).maybeSingle();
    proximoSrc = p?.url ?? null;
    const { data: nomes } = await supabasePublic.from('cinema').select('id,titulo').in('id', fila);
    const porId = new Map((nomes || []).map((n: any) => [String(n.id), n.titulo as string]));
    proximos = fila.filter((id) => porId.has(id)).slice(0, 5).map((id, k, arr) => ({
      titulo: porId.get(id) || '',
      href: `/filmes/${id}/assistir${arr.slice(k + 1).length ? `?fila=${arr.slice(k + 1).join(',')}` : ''}`
    }));
  }

  const fonte = await escolherFonte('filme', filme.id, corrigirUrlArchive(filme.url));

  return (
    <>
      <div className="abertura-cinema" aria-hidden="true" />
      <AjudaPlayer titulo={filme.titulo} poster={(filme as any).poster || null} />
      <InfoNaPausa titulo={filme.titulo} sinopse={String(filme.description || '')} elenco={(Array.isArray((filme as any).elenco) ? (filme as any).elenco : []).map((a: any) => String(a?.nome || a || '')).filter(Boolean)} />
    <Player
      titulo={filme.titulo}
      src={fonte.src}
      poster={filme.backdrop || filme.banner}
      subtitles={listaParaPlayer(filme.subtitles)}
      audioTracks={listaParaPlayer(filme.audio_tracks)}
      contentId={String(filme.id)}
      userId={usuario.user?.id ?? null}
      startAt={startAt}
      nextEpisodeHref={proximoHref}
      proximoSrc={proximoSrc}
      proximos={proximos}
      exitHref="/filmes"
    />
    </>
  );
}
