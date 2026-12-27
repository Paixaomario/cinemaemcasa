import { InfoNaPausa } from '@/components/InfoNaPausa';
import { AjudaPlayer } from '@/components/AjudaPlayer';
import { corrigirUrlArchive, listaParaPlayer } from '@/lib/faixas';
import { supabasePublic, supabaseServer } from '@/lib/supabase/server';
import { Player } from '@/components/Player';
import { lerPosicaoSalva } from '@/lib/progresso';
import { escolherFonte } from '@/lib/versaoLeve';
import type { Episodio } from '@/lib/types';
import { notFound } from 'next/navigation';

async function getEpisodio(id: string): Promise<Episodio | null> {
  const { data } = await supabasePublic.from('episodios').select('*').eq('id_n', id).maybeSingle();
  return data;
}

// Página de EXIBIÇÃO do episódio — tela cheia, sem rolagem vertical.
// Botão Sair volta para a listagem de Séries.
export default async function AssistirEpisodioPage({
  params,
  searchParams
}: {
  params: { id: string; episodioId: string };
  searchParams: { proximo?: string; t?: string };
}) {
  const episodio = await getEpisodio(params.episodioId);
  if (!episodio) notFound();
  const { data: usuario } = await supabaseServer.auth.getUser();

  // Só o endereço do arquivo do próximo episódio (1 consulta leve) para pré-carregar o início.
  let proximoSrc: string | null = null;
  if (searchParams.proximo) {
    const { data: prox } = await supabasePublic.from('episodios').select('arquivo').eq('id_n', searchParams.proximo).maybeSingle();
    proximoSrc = prox?.arquivo ?? null;
  }

  // Próximos episódios da temporada (lista do menu do player).
  let proximos: { titulo: string; href: string }[] = [];
  if (episodio.temporada_id) {
    const { data: todos } = await supabasePublic.from('episodios').select('id_n,numero_episodio,titulo').eq('temporada_id', episodio.temporada_id).order('numero_episodio', { ascending: true });
    const lista = (todos || []) as any[];
    const i = lista.findIndex((e) => String(e.id_n) === String(episodio.id_n));
    proximos = lista.slice(i + 1, i + 6).map((e, k, arr) => ({
      titulo: `${e.numero_episodio}. ${e.titulo || 'Episódio'}`,
      href: `/series/${params.id}/assistir/${e.id_n}${arr[k + 1] ? `?proximo=${arr[k + 1].id_n}` : ''}`
    }));
  }

  // Encadeia a sequência: descobre o episódio seguinte ao "próximo" (maratona).
  let depoisDoProximo: string | null = null;
  if (searchParams.proximo && episodio.temporada_id) {
    const { data: lista } = await supabasePublic.from('episodios').select('id_n').eq('temporada_id', episodio.temporada_id).order('numero_episodio', { ascending: true });
    const ids = (lista || []).map((e: any) => String(e.id_n));
    const i = ids.indexOf(String(searchParams.proximo));
    if (i >= 0 && ids[i + 1]) depoisDoProximo = ids[i + 1];
  }

  const { data: marca } = await supabasePublic.from('marcas_abertura').select('inicio,fim').eq('serie_id', params.id).maybeSingle();

  const startAt = searchParams.t !== undefined && Number.isFinite(Number(searchParams.t)) ? Number(searchParams.t) : await lerPosicaoSalva(usuario.user?.id, String(-episodio.id_n));

  const fonte = await escolherFonte('episodio', episodio.id_n, corrigirUrlArchive(episodio.arquivo));

  return (
    <>
      <div className="abertura-cinema" aria-hidden="true" />
      <AjudaPlayer titulo={episodio.titulo || 'Episódio'} subtitulo={`Episódio ${episodio.numero_episodio}`} />
      <InfoNaPausa titulo={episodio.titulo || 'Episódio'} subtitulo={`Episódio ${episodio.numero_episodio}`} sinopse={String((episodio as any).descricao || (episodio as any).sinopse || '')} />
    <Player
      titulo={episodio.titulo || undefined}
      subtitulo={`Episódio ${episodio.numero_episodio}`}
      src={fonte.src}
      poster={episodio.banner || episodio.imagem_500}
      subtitles={listaParaPlayer(episodio.subtitles)}
      audioTracks={listaParaPlayer(episodio.audio_tracks)}
      // Episódio = id NEGATIVO (filme = id positivo): os dois ids vêm de
      // tabelas diferentes e podem coincidir, e assim "Continuar assistindo"
      // sabe qual é qual sem mudar a estrutura do banco.
      contentId={String(-episodio.id_n)}
      userId={usuario.user?.id ?? null}
      startAt={startAt}
      nextEpisodeHref={
        searchParams.proximo ? `/series/${params.id}/assistir/${searchParams.proximo}${depoisDoProximo ? `?proximo=${depoisDoProximo}` : ''}` : null
      }
      proximoSrc={proximoSrc}
      proximos={proximos}
      aberturaInicio={marca?.inicio ?? null}
      aberturaFim={marca?.fim ?? null}
      exitHref="/series"
    />
    </>
  );
}
