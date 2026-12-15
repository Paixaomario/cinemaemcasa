import { unstable_cache } from 'next/cache';
import { supabasePublic } from './supabase/server';

// Contagens mostradas ao lado do nome de cada categoria. Cada contagem
// fica em cache por 10 minutos: conteúdo novo entra no número sozinho
// em até 10 min, sem pesar o banco a cada visita.
const REVALIDAR_S = 600;

async function contarFilmes(categoria: string): Promise<number> {
  const { count } = await supabasePublic
    .from('cinema')
    .select('id', { count: 'exact', head: true })
    .eq('type', 'movie')
    .ilike('category', `%${categoria}%`);
  return count ?? 0;
}

async function contarSeries(genero: string): Promise<number> {
  const { count } = await supabasePublic
    .from('series')
    .select('id_n', { count: 'exact', head: true })
    .eq('genero', genero);
  return count ?? 0;
}

async function contarFilmesVariasCategorias(categoriasJuntas: string): Promise<number> {
  const categorias = categoriasJuntas.split('||').filter(Boolean);
  if (categorias.length === 0) return 0;
  const { count } = await supabasePublic
    .from('cinema')
    .select('id', { count: 'exact', head: true })
    .eq('type', 'movie')
    .or(categorias.map((c) => `category.ilike.%${c.replace(/[,()]/g, ' ')}%`).join(','));
  return count ?? 0;
}

export const contarFilmesDaCategoria = unstable_cache(contarFilmes, ['contagem-filmes'], {
  revalidate: REVALIDAR_S
});
export const contarSeriesDoGenero = unstable_cache(contarSeries, ['contagem-series'], {
  revalidate: REVALIDAR_S
});
const contarVarias = unstable_cache(contarFilmesVariasCategorias, ['contagem-filmes-varias'], {
  revalidate: REVALIDAR_S
});
export const contarFilmesDeCategorias = (categorias: string[]) => contarVarias(categorias.join('||'));
