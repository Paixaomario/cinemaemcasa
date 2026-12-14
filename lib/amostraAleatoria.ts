import type { SupabaseClient } from '@supabase/supabase-js';
import type { Cinema } from './types';

function embaralhar<T>(lista: T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

interface Opcoes {
  quantidade: number;
  tipo?: 'movie' | 'series';
  categorias?: string[] | null;
  excluirIds?: Set<number>;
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
  const { quantidade, tipo, categorias, excluirIds } = opcoes;
  const janela = Math.max(quantidade * 4, 24);

  const montar = (cabecalho: boolean) => {
    let q = cabecalho
      ? cliente.from('cinema').select('id', { count: 'exact', head: true })
      : cliente.from('cinema').select('*');
    if (tipo) q = q.eq('type', tipo);
    if (categorias && categorias.length > 0) q = q.in('category', categorias);
    return q;
  };

  const { count } = await montar(true);
  const total = count ?? 0;
  if (total === 0) return [];

  const maxInicio = Math.max(0, total - janela);
  const inicio = Math.floor(Math.random() * (maxInicio + 1));
  const { data } = await montar(false).order('id', { ascending: true }).range(inicio, inicio + janela - 1);

  const candidatos = embaralhar((data || []) as Cinema[]).filter((c) => !excluirIds?.has(c.id));
  return candidatos.slice(0, quantidade);
}
