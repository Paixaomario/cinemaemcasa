import { tmdbFetch } from './tmdb';

/** Logotipo oficial do título (PNG transparente) no TMDB: português, depois inglês, depois sem idioma. null se não houver. */
export async function getLogoTitulo(tmdbId: number | null | undefined, tipo: 'movie' | 'series'): Promise<string | null> {
  if (!tmdbId) return null;
  const d = await tmdbFetch(`/${tipo === 'series' ? 'tv' : 'movie'}/${tmdbId}/images?include_image_language=pt,en,null`);
  const logos: { file_path: string; iso_639_1: string | null; vote_average?: number; width?: number }[] = d?.logos || [];
  const ordem = ['pt', 'en', null];
  for (const idioma of ordem) {
    const l = logos.filter((x) => x.iso_639_1 === idioma && !/\.svg$/i.test(x.file_path)).sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0))[0];
    if (l) return `https://image.tmdb.org/t/p/w500${l.file_path}`;
  }
  return null;
}
