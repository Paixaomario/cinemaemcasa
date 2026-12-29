import { unstable_cache } from 'next/cache';
import { supabasePublic } from './supabase/server';
import { montarCards, type CardGenero } from './cardsGenero';

// Um card por gênero de série (capa em paisagem da série mais bem avaliada, sem repetir entre cards). Cache de 1 hora.
async function montar(): Promise<CardGenero[]> {
  try {
    const { data } = await supabasePublic
      .from('series')
      .select('id_n,genero,banner,rating')
      .not('genero', 'is', null)
      .order('rating', { ascending: false })
      .limit(800);
    const itens = ((data || []) as any[]).map((s) => ({ id: Number(s.id_n), generos: String(s.genero || '').split(','), capa: (s.banner || null) as string | null, nota: Number(s.rating) || 0 }));
    return montarCards(itens, 3, 12);
  } catch {
    return [];
  }
}

export const getCardsGeneroSeries = unstable_cache(montar, ['cards-genero-series-home-v2'], { revalidate: 3600 });
