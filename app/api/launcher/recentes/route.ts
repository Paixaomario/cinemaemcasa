// Rota pública (só leitura) para o launcher nativo da TV (webOS).
//
// Devolve os títulos mais recém-chegados ao catálogo (filmes + séries),
// cruzando com o que já está salvo no banco (nunca inventa nada fora dele).
// Como a lista é sempre "os N mais recentes por created_at", o mais antigo
// sai sozinho a cada novo título adicionado — sem precisar de rotina semanal.
//
// Uso:  GET /api/launcher/recentes
import { NextResponse } from 'next/server';
import { supabasePublic } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 's-maxage=1800, stale-while-revalidate=3600'
};

const QUANTIDADE = 10;

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET() {
  const { data: recentes, error } = await supabasePublic
    .from('search_catalog')
    .select('source_table, source_id, tipo, titulo, descricao, genero, ano, poster, banner')
    .order('created_at', { ascending: false })
    .limit(QUANTIDADE);

  if (error || !recentes) {
    return NextResponse.json({ itens: [] }, { status: 200, headers: CORS });
  }

  const idsFilmes = recentes.filter((r) => r.source_table === 'cinema').map((r) => r.source_id);
  const idsSeries = recentes.filter((r) => r.source_table === 'series').map((r) => r.source_id);

  const [filmesExtra, seriesExtra] = await Promise.all([
    idsFilmes.length
      ? supabasePublic.from('cinema').select('id, rating, duration').in('id', idsFilmes)
      : Promise.resolve({ data: [] as any[] }),
    idsSeries.length
      ? supabasePublic.from('series').select('id_n, rating').in('id_n', idsSeries)
      : Promise.resolve({ data: [] as any[] })
  ]);

  const ratingFilmes = new Map((filmesExtra.data || []).map((f: any) => [f.id, f]));
  const ratingSeries = new Map((seriesExtra.data || []).map((s: any) => [s.id_n, s]));

  const itens = recentes.map((r) => {
    const extra =
      r.source_table === 'cinema' ? ratingFilmes.get(r.source_id) : ratingSeries.get(r.source_id);
    const caminho = r.tipo === 'series' ? 'series' : 'filmes';
    return {
      id: r.source_id,
      tipo: r.tipo,
      titulo: r.titulo,
      sinopse: r.descricao || '',
      genero: r.genero || '',
      ano: r.ano || null,
      nota: extra?.rating ?? null,
      duracao: extra?.duration ?? null,
      poster: r.poster || null,
      banner: r.banner || r.poster || null,
      // Abre direto a página de exibição do próprio site (PWA); o player não é tocado aqui.
      caminho: `/${caminho}/${r.source_id}/assistir`
    };
  });

  return NextResponse.json({ itens }, { status: 200, headers: CORS });
}
