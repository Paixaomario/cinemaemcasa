import { unstable_cache } from 'next/cache';
import { supabasePublic } from './supabase/server';
import { tamanhoTMDB } from './exibicao';
import type { CardGenero } from './generosHome';

const MIN_TITULOS = 3;
const MAX_CARDS = 12;
const IGNORAR = /adulto|lan[cç]amento|^\d{4}$/i;
// "Action & Adventure", "Sci-Fi & Fantasy" etc. vêm do TMDB em inglês: ficam de fora dos cards (os gêneros em português cobrem).
const INGLES = /&/;

// Um card por gênero de série, com a capa em paisagem da série mais bem avaliada do gênero. Cache de 1 hora.
async function montar(): Promise<CardGenero[]> {
  try {
    const { data } = await supabasePublic
      .from('series')
      .select('id_n,genero,banner,capa,rating')
      .not('genero', 'is', null)
      .order('rating', { ascending: false })
      .limit(800);
    const porGenero = new Map<string, { nome: string; total: number; capa: string | null }>();
    for (const s of (data || []) as any[]) {
      const tokens: string[] = String(s.genero || '')
        .split(',')
        .map((t) => t.trim())
        .filter((t) => t && !IGNORAR.test(t) && !INGLES.test(t));
      for (const t of new Set(tokens)) {
        const k = t.toLowerCase();
        const atual = porGenero.get(k) || { nome: t, total: 0, capa: null };
        atual.total += 1;
        if (!atual.capa) atual.capa = s.banner || s.capa || null;
        porGenero.set(k, atual);
      }
    }
    return [...porGenero.values()]
      .filter((v) => v.total >= MIN_TITULOS && v.capa)
      .sort((a, b) => b.total - a.total)
      .slice(0, MAX_CARDS)
      .map((v) => ({ nome: v.nome, total: v.total, capa: tamanhoTMDB(v.capa as string, 'w780') || (v.capa as string) }));
  } catch {
    return [];
  }
}

export const getCardsGeneroSeries = unstable_cache(montar, ['cards-genero-series-home'], { revalidate: 3600 });
