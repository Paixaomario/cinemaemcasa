/**
 * Endereço da imagem de miniaturas do vídeo: mesmo caminho com "-thumbs.jpg"
 * no lugar da extensão (gerada por scripts/gerar-miniaturas.sh). null se não der para derivar.
 */
export function urlSprite(srcVideo: string | null | undefined): string | null {
  if (!srcVideo) return null;
  const url = srcVideo.trim().replace(/^http:\/\//i, 'https://');
  const sprite = url.replace(/\.(mp4|mkv|avi|mov|webm|m3u8)(\?.*)?$/i, '-thumbs.jpg');
  return sprite === url ? null : sprite;
}

/** Posição (px) do quadro na grade 10x10 de 160x90 para o tempo t. */
export function posicaoQuadro(t: number, duracao: number): string {
  if (!duracao || duracao <= 0) return '0px 0px';
  const i = Math.max(0, Math.min(99, Math.floor((t / duracao) * 100)));
  return `-${(i % 10) * 160}px -${Math.floor(i / 10) * 90}px`;
}
