import { COLS_CINEMA_LISTA, COLS_SERIE_LISTA } from './colunas';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Cinema } from './types';
import { getFilmesIndisponiveis } from './indisponiveis';

function embaralhar<T>(lista: T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

// Quantidade de linhas por filtro: guardada 10 min na memória da função (muda raramente; poupa 1 consulta por seção).
const contagens = new Map<string, { n: number; ate: number }>();

interface Opcoes {
  quantidade: number;
  tipo?: 'movie' | 'series';
  categorias?: string[] | null;
  excluirIds?: Set<number>;
  /** Remove conteúdo adulto (category contendo "adulto"). */
  semAdulto?: boolean;
}

/**
 * Amostra ALEATÓRIA de verdade do catálogo inteiro (funciona com
 * 100 mil+ títulos): conta quantas linhas existem, sorteia uma posição
 * qualquer e lê só uma janela pequena a partir dela. Nunca varre a
 * tabela toda e não depende da coluna de ordenação — por isso a Home
 * muda a cada carregamento.
 */
export async function amostrarCinema(// eslint-disable-next-line @typescript-eslint/no-explicit-any
  cliente: SupabaseClient<any, any, any>, opcoes: Opcoes): Promise<Cinema[]> {
  const { quantidade, tipo, categorias, excluirIds, semAdulto } = opcoes;
  const janela = Math.max(quantidade * 4, 24);

  const montar = (cabecalho: boolean) => {
    let q = cabecalho
      ? cliente.from('cinema').select('id', { count: 'exact', head: true })
      : cliente.from('cinema').select(COLS_CINEMA_LISTA);
    if (tipo) q = q.eq('type', tipo);
    // O campo `category` pode ter várias categorias juntas ("Ação, Marvel"),
    // por isso busca por "contém" (ilike), não por igualdade exata.
    if (categorias && categorias.length > 0) {
      q = q.or(categorias.map((c) => `category.ilike.%${c.replace(/[,()]/g, ' ')}%`).join(','));
    }
    if (semAdulto) q = q.or('category.is.null,category.not.ilike.%adulto%');
    return q;
  };

  const chaveContagem = JSON.stringify([tipo, categorias, semAdulto]);
  let total = 0;
  const guardada = contagens.get(chaveContagem);
  if (guardada && guardada.ate > Date.now()) total = guardada.n;
  else {
    const { count } = await montar(true);
    total = count ?? 0;
    if (total > 0) contagens.set(chaveContagem, { n: total, ate: Date.now() + 10 * 60_000 });
  }
  if (total === 0) return [];

  const maxInicio = Math.max(0, total - janela);
  const inicio = Math.floor(Math.random() * (maxInicio + 1));
  const { data } = await montar(false).order('id', { ascending: true }).range(inicio, inicio + janela - 1);

  const mortos = new Set<number>(await getFilmesIndisponiveis().catch(() => [] as number[]));
  const candidatos = embaralhar((data || []) as Cinema[]).filter((c) => !excluirIds?.has(c.id) && !mortos.has(Number(c.id)));
  return candidatos.slice(0, quantidade);
}
