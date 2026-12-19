import { tmdbFetch } from './tmdb';
import { supabasePublic } from './supabase/server';
import { COLS_CINEMA_LISTA } from './colunas';
import type { Cinema } from './types';

/**
 * Outros filmes da mesma coleção/saga (TMDB) — mas SÓ os que existem no seu banco (cruza pelo tmdb_id).
 * Sem coleção, ou sem nenhum outro filme no catálogo, devolve null e nada aparece.
 */
export async function getColecaoDoFilme(tmdbId: number | null | undefined, idAtual: number): Promise<{ nome: string; filmes: Cinema[] } | null> {
  if (!tmdbId) return null;
  const det = await tmdbFetch(`/movie/${tmdbId}?language=pt-BR`);
  const col = det?.belongs_to_collection;
  if (!col?.id) return null;
  const dados = await tmdbFetch(`/collection/${col.id}?language=pt-BR`);
  const ids: number[] = (dados?.parts || []).map((p: any) => p.id).filter((n: number) => n && n !== tmdbId);
  if (ids.length === 0) return null;
  const { data } = await supabasePublic.from('cinema').select(COLS_CINEMA_LISTA).eq('type', 'movie').in('tmdb_id', ids).neq('id', idAtual).limit(20);
  const filmes = (data || []) as Cinema[];
  return filmes.length ? { nome: String(col.name || 'Coleção'), filmes } : null;
}
