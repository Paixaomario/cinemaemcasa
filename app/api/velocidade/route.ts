import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// Teste de velocidade do aparelho (usado por components/QualidadeAuto.tsx). Bytes ALEATÓRIOS de propósito:
// dados que se repetem seriam comprimidos no caminho e o teste daria um número falso. Tamanho limitado (máx. 1 MB).
export async function GET(req: Request) {
  // só para quem está logado (evita que desconhecidos usem o teste para gastar a banda do plano gratuito)
  if (!/(?:^|;\s*)sb-[^=]*auth-token/.test(req.headers.get('cookie') || '')) return new NextResponse(null, { status: 401 });
  const n = Math.min(1_000_000, Math.max(50_000, Number(new URL(req.url).searchParams.get('b')) || 250_000));
  const corpo = new Uint8Array(n);
  for (let i = 0; i < n; i += 65_536) crypto.getRandomValues(corpo.subarray(i, Math.min(i + 65_536, n)));
  return new NextResponse(corpo, {
    headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store, no-transform', 'Content-Encoding': 'identity' }
  });
}
