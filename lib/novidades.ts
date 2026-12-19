import { supabaseBrowser } from './supabase/client';

const DIAS_NOVO = 14;
const CHAVE = 'series_ep_novo_v1';
let promessa: Promise<Set<number>> | null = null;

/** true se o título foi adicionado há menos de 14 dias. */
export function ehNovo(criadoEm?: string | null): boolean {
  if (!criadoEm) return false;
  const t = new Date(criadoEm).getTime();
  return !Number.isNaN(t) && Date.now() - t < DIAS_NOVO * 86400000;
}

/**
 * Ids das séries com episódio novo nos últimos 7 dias. UMA consulta por
 * sessão (cache de 30 min no navegador, compartilhada por todas as capas)
 * para não gastar o plano grátis do Supabase.
 */
export function seriesComEpisodioNovo(): Promise<Set<number>> {
  if (promessa) return promessa;
  promessa = (async () => {
    try {
      const bruto = sessionStorage.getItem(CHAVE);
      if (bruto) {
        const { ate, ids } = JSON.parse(bruto);
        if (Date.now() < ate) return new Set<number>(ids);
      }
    } catch { /* sem cache */ }
    const ids = new Set<number>();
    try {
      const limite = new Date(Date.now() - 7 * 86400000).toISOString();
      const { data: eps } = await supabaseBrowser.from('episodios').select('temporada_id').gte('created_at', limite).limit(300);
      const tempIds = Array.from(new Set((eps || []).map((e: any) => e.temporada_id).filter(Boolean))).slice(0, 60);
      if (tempIds.length) {
        const { data: temps } = await supabaseBrowser.from('temporadas').select('serie_id').in('id_n', tempIds as number[]);
        (temps || []).forEach((t: any) => t.serie_id && ids.add(t.serie_id));
      }
      try { sessionStorage.setItem(CHAVE, JSON.stringify({ ate: Date.now() + 30 * 60000, ids: Array.from(ids) })); } catch { /* ignora */ }
    } catch { /* falha silenciosa: só some o selo */ }
    return ids;
  })();
  return promessa;
}
