import { supabasePublic, supabaseServer } from '@/lib/supabase/server';
import { Player } from '@/components/Player';
import { lerPosicaoSalva } from '@/lib/progresso';
import type { Cinema } from '@/lib/types';
import { notFound } from 'next/navigation';

async function getFilme(id: string): Promise<Cinema | null> {
  const { data } = await supabasePublic.from('cinema').select('*').eq('id', id).maybeSingle();
  return data;
}

// Página de EXIBIÇÃO — só o player em tela cheia, sem rolagem vertical,
// separada da página de detalhes (informações ficam em /filmes/[id]).
// Botão Sair volta para a listagem de Filmes.
export default async function AssistirFilmePage({ params }: { params: { id: string } }) {
  const filme = await getFilme(params.id);
  if (!filme) notFound();

  // Sem o usuário o player não salvava o progresso — era por isso que
  // "Continuar assistindo" nunca aparecia.
  const { data: usuario } = await supabaseServer.auth.getUser();

  const startAt = await lerPosicaoSalva(usuario.user?.id, String(filme.id));

  return (
    <Player
      titulo={filme.titulo}
      src={filme.url}
      poster={filme.backdrop || filme.banner}
      subtitles={filme.subtitles}
      audioTracks={filme.audio_tracks}
      contentId={String(filme.id)}
      userId={usuario.user?.id ?? null}
      startAt={startAt}
      nextEpisodeHref={null}
      exitHref="/filmes"
    />
  );
}
