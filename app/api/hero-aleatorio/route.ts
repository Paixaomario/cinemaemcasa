import { NextRequest, NextResponse } from 'next/server';
import { supabasePublic } from '@/lib/supabase/server';
import { enrichHero } from '@/lib/heroEnrichment';
import { amostrarCinema } from '@/lib/amostraAleatoria';

// Sempre dinâmico: cada chamada sorteia um título diferente.
export const dynamic = 'force-dynamic';

// Usada pelo banner hero quando a lista local acaba: sorteia um filme
// de QUALQUER posição do catálogo (sem limite) que ainda não passou no
// aparelho (?excluir=id1,id2,...). Se o catálogo todo já foi mostrado,
// avisa (`cicloEsgotado`) para o banner zerar o histórico e recomeçar.
export async function GET(req: NextRequest) {
  const params = new URL(req.url).searchParams;
  const excluirParam = params.get('excluir') || '';
  // Páginas restritas: /infantil só sorteia a categoria pedida e perfil
  // infantil nunca sorteia conteúdo adulto.
  const categoria = params.get('categoria');
  const filtros = {
    categorias: categoria ? [categoria] : null,
    semAdulto: params.get('infantil') === '1' || !!categoria
  };
  const excluir = new Set(
    excluirParam
      .split(',')
      .map((v) => Number(v))
      .filter((n) => Number.isFinite(n) && n > 0)
  );

  for (let tentativa = 0; tentativa < 6; tentativa++) {
    const [item] = await amostrarCinema(supabasePublic, { quantidade: 1, tipo: 'movie', excluirIds: excluir, ...filtros });
    if (item) {
      return NextResponse.json({ item: await enrichHero(item), cicloEsgotado: false });
    }
  }

  // Nada novo encontrado: reinicia o ciclo com qualquer título.
  const [qualquer] = await amostrarCinema(supabasePublic, { quantidade: 1, tipo: 'movie', ...filtros });
  return NextResponse.json({
    item: qualquer ? await enrichHero(qualquer) : null,
    cicloEsgotado: true
  });
}
