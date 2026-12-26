import { ImageResponse } from 'next/og';
import { LARGURA_OG, ALTURA_OG, reduzido, cartaoSite, postersDoCatalogo } from '@/lib/ogCards';

export const runtime = 'edge';

// Imagem de compartilhamento do sistema (aparece no WhatsApp, Telegram etc. quando o link é enviado).
export async function GET() {
  const posters = await postersDoCatalogo(14);
  return new ImageResponse(reduzido(cartaoSite(posters)), {
    width: LARGURA_OG,
    height: ALTURA_OG,
    headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' }
  });
}
