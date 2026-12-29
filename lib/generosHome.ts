import { unstable_cache } from 'next/cache';
import { supabasePublic } from './supabase/server';
import { getFilmesIndisponiveis } from './indisponiveis';
import { montarCards, type CardGenero } from './cardsGenero';

export type { CardGenero };

// Um card por gênero de filme, com capa em paisagem do título mais bem avaliado (sem repetir capa entre cards).
// UMA consulta leve, em cache por 1 hora para o sistema inteiro: custo desprezível no plano gratuito.
async function montar(): Promise<CardGenero[]> {
  try {
    const { data } = await supabasePublic
      .from('cinema')
      .select('id,category,backdrop,banner,rating')
      .eq('type', 'movie')
      .not('category', 'is', null)
      .order('rating', { ascending: false })
      .limit(1500);
    const fora = new Set(await getFilmesIndisponiveis());
    const itens = ((data || []) as any[])
      .filter((f) => !fora.has(Number(f.id)))
      .map((f) => ({ id: Number(f.id), generos: String(f.category || '').split(','), capa: (f.backdrop || f.banner || null) as string | null, nota: Number(f.rating) || 0 }));
    return montarCards(itens, 5, 14);
  } catch {
    return [];
  }
}

export const getCardsGenero = unstable_cache(montar, ['cards-genero-home-v2'], { revalidate: 3600 });
