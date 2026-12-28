import { unstable_cache } from 'next/cache';
import { supabasePublic } from './supabase/server';
import { getFilmesIndisponiveis } from './indisponiveis';
import { tamanhoTMDB } from './exibicao';

export interface CardGenero {
  nome: string;
  total: number;
  capa: string;
}

const MIN_TITULOS = 5;
const MAX_CARDS = 14;
const IGNORAR = /adulto|lan[cç]amento|filme de|^\d{4}$/i;

// Um card por gênero, com a capa (paisagem) do título mais bem avaliado daquele gênero.
// UMA consulta leve ao banco, guardada em cache por 1 hora para todo o sistema: custo desprezível no plano gratuito.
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
    const porGenero = new Map<string, { total: number; capa: string | null }>();
    for (const f of (data || []) as any[]) {
      if (fora.has(Number(f.id))) continue;
      const tokens: string[] = String(f.category || '')
        .split(',')
        .map((t) => t.trim())
        .filter((t) => t && !IGNORAR.test(t));
      for (const t of new Set(tokens)) {
        const chave = t.toLowerCase();
        const atual = porGenero.get(chave) || { total: 0, capa: null };
        atual.total += 1;
        // como a lista vem da melhor nota para a pior, a primeira capa em paisagem encontrada é a do melhor título
        if (!atual.capa) atual.capa = f.backdrop || f.banner || null;
        porGenero.set(chave, atual);
      }
    }
    const nomes = new Map<string, string>();
    for (const f of (data || []) as any[])
      for (const t of String(f.category || '').split(',').map((x) => x.trim()))
        if (t && !nomes.has(t.toLowerCase())) nomes.set(t.toLowerCase(), t);
    return [...porGenero.entries()]
      .filter(([, v]) => v.total >= MIN_TITULOS && v.capa)
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, MAX_CARDS)
      .map(([k, v]) => ({ nome: nomes.get(k) || k, total: v.total, capa: tamanhoTMDB(v.capa as string, 'w780') || (v.capa as string) }));
  } catch {
    return [];
  }
}

export const getCardsGenero = unstable_cache(montar, ['cards-genero-home'], { revalidate: 3600 });
