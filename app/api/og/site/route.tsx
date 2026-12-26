import { ImageResponse } from 'next/og';
import { cartaoSite, postersDoCatalogo } from '@/lib/ogCards';

export const runtime = 'edge';

// Imagem de compartilhamento do sistema (aparece no WhatsApp, Telegram etc. quando o link é enviado).
export async function GET() {
  const posters = await postersDoCatalogo(24);
  return new ImageResponse(cartaoSite(posters), {
    width: 1200,
    height: 630,
    headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' }
  });
}
