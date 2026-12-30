import { NextResponse } from 'next/server';
import { getFilmesIndisponiveis, getSeriesEmBreve } from '@/lib/indisponiveis';

export const dynamic = 'force-dynamic';

// Ids dos filmes e das séries inteiras sem vídeo no momento ("EM BREVE" na capa). Só para quem está logado.
export async function GET(req: Request) {
  if (!/(?:^|;\s*)sb-[^=]*auth-token/.test(req.headers.get('cookie') || '')) return new NextResponse(null, { status: 401 });
  const [filmes, series] = await Promise.all([getFilmesIndisponiveis().catch(() => []), getSeriesEmBreve().catch(() => [])]);
  return NextResponse.json({ filmes, series }, { headers: { 'Cache-Control': 'private, max-age=300' } });
}
