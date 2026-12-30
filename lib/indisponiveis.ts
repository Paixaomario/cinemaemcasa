import { unstable_cache } from 'next/cache';
import { supabasePublic } from './supabase/server';

// Filmes/episódios com vídeo morto (tabela video_revisao, preenchida pela auditoria e pela verificação
// automática de links). A Home deixa de sugerir esses títulos; a página do título continua abrindo.
// Cache de 5 minutos: no máximo 1 consulta pequena a cada 5 min para todo o sistema.
async function ler(tipo: 'filme' | 'episodio'): Promise<number[]> {
  try {
    const { data } = await supabasePublic.rpc('ids_indisponiveis', { p_tipo: tipo });
    return Array.isArray(data) ? data.map(Number).filter((n) => Number.isFinite(n)) : [];
  } catch {
    return [];
  }
}

export const getFilmesIndisponiveis = unstable_cache(() => ler('filme'), ['ids-filmes-indisponiveis'], { revalidate: 300 });
export const getEpisodiosIndisponiveis = unstable_cache(() => ler('episodio'), ['ids-episodios-indisponiveis'], { revalidate: 300 });

// Séries em que TODOS os episódios estão sem vídeo (recebem o selo "EM BREVE" na capa).
export const getSeriesEmBreve = unstable_cache(async (): Promise<number[]> => {
  try {
    const { data } = await supabasePublic.rpc('series_em_breve');
    return Array.isArray(data) ? data.map(Number).filter((n) => Number.isFinite(n)) : [];
  } catch {
    return [];
  }
}, ['ids-series-em-breve'], { revalidate: 300 });
