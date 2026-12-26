import { ImageResponse } from 'next/og';
import { LARGURA_OG, ALTURA_OG, reduzido, cartaoSite, cartaoTitulo, dadosDoTitulo, postersDoCatalogo } from '@/lib/ogCards';

export const runtime = 'edge';

// Imagem de compartilhamento de UM título (?tipo=filmes|series&id=123). Conteúdo adulto ou inexistente = cartão geral do sistema.
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const d = await dadosDoTitulo(String(p.get('tipo')), String(p.get('id')));
  const el = d && !d.adulto && d.poster ? cartaoTitulo(d) : cartaoSite(await postersDoCatalogo(14));
  return new ImageResponse(reduzido(el), {
    width: LARGURA_OG,
    height: ALTURA_OG,
    headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' }
  });
}
