import { listaParaPlayer } from './faixas';

const NOMES: Record<string, string> = { pt: 'Português', 'pt-br': 'Português', ptbr: 'Português', en: 'Inglês', es: 'Espanhol', fr: 'Francês', de: 'Alemão', it: 'Italiano', ja: 'Japonês', ko: 'Coreano', zh: 'Chinês' };
const nome = (l: string) => NOMES[l.toLowerCase()] || l;

/**
 * Resume o que o banco tem sobre áudios e legendas de um título.
 * - legendas: SÓ as que têm arquivo (funcionam no player).
 * - audios: idiomas informados (sigla ou faixa com arquivo); `alternativos` = faixas com arquivo que dá para trocar no player.
 */
export function resumoIdiomas(subtitles: unknown, audioTracks: unknown) {
  const leg = listaParaPlayer(subtitles).filter((f) => f.url || f.src).map((f) => nome(String(f.label || f.srclang || f.lang || 'Português')));
  const audArq = listaParaPlayer(audioTracks).filter((f) => f.url || f.src).map((f) => nome(String(f.label || (f as any).language || f.lang || 'Português')));
  const siglas = Array.isArray(audioTracks) ? (audioTracks as unknown[]).filter((x) => typeof x === 'string').map((x) => nome(String(x))) : [];
  const audios = Array.from(new Set([...audArq, ...siglas]));
  return { legendas: Array.from(new Set(leg)), audios, alternativos: audArq.length };
}
