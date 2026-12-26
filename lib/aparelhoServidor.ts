import { headers } from 'next/headers';
import { qualidadeMaximaTMDB, tamanhoTMDB } from './exibicao';

// Só no servidor. TV (webOS, Tizen, Android TV, Fire TV…) tem pouca memória e processador fraco:
// imagem "original" do TMDB (1–2 MB por banner) deixa a navegação lenta. Lá usamos 1280 px (≈200 KB),
// que continua nítida em tela cheia de 1080p. Nos demais aparelhos nada muda (qualidade máxima).
export function ehTVServidor(): boolean {
  try {
    return /web0s|webos|smart-?tv|tizen|hbbtv|netcast|bravia|aft[a-z]|android ?tv|googletv|crkey/i.test(headers().get('user-agent') || '');
  } catch {
    return false;
  }
}

export function imagemGrande(url: string | null | undefined): string | null {
  return ehTVServidor() ? tamanhoTMDB(url, 'w1280') : qualidadeMaximaTMDB(url);
}
