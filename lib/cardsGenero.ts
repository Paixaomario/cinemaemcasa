import { tamanhoTMDB } from './exibicao';

export interface CardGenero {
  nome: string;
  total: number;
  /** Capas candidatas em paisagem (a 1ª é a principal; as outras são reservas caso a imagem não abra). */
  capas: string[];
  /** Compatibilidade: igual a capas[0]. */
  capa: string;
}

export interface ItemGenero {
  id: number;
  generos: string[];
  /** Imagem em PAISAGEM (backdrop/banner). Nunca o pôster vertical. */
  capa: string | null;
  nota: number;
}

const IGNORAR = /adulto|lan[cç]amento|filme de|^\d{4}$|&/i;

/**
 * Monta os cards de gênero com capas SEM REPETIÇÃO entre cards: gêneros com menos opções escolhem primeiro,
 * e uma capa já usada como principal por outro card não é usada de novo. Cada card guarda até 4 candidatas
 * (reservas), porque às vezes o TMDB não serve a imagem de um título.
 * `itens` deve vir ordenado da melhor nota para a pior.
 */
export function montarCards(itens: ItemGenero[], minTitulos: number, maxCards: number): CardGenero[] {
  const grupos = new Map<string, { nome: string; total: number; cands: { id: number; url: string }[] }>();
  for (const it of itens) {
    const vistos = new Set<string>();
    for (const bruto of it.generos) {
      const nome = bruto.trim();
      const k = nome.toLowerCase();
      if (!nome || IGNORAR.test(nome) || vistos.has(k)) continue;
      vistos.add(k);
      const g = grupos.get(k) || { nome, total: 0, cands: [] };
      g.total += 1;
      if (it.capa) g.cands.push({ id: it.id, url: it.capa });
      grupos.set(k, g);
    }
  }
  const validos = [...grupos.values()].filter((g) => g.total >= minTitulos && g.cands.length > 0);
  // quem tem menos candidatas escolhe primeiro
  const ordemEscolha = [...validos].sort((a, b) => a.cands.length - b.cands.length || b.total - a.total);
  const usados = new Set<number>();
  const principal = new Map<string, number>();
  for (const g of ordemEscolha) {
    const livre = g.cands.find((c) => !usados.has(c.id));
    if (livre) { usados.add(livre.id); principal.set(g.nome, livre.id); }
  }
  return validos
    .filter((g) => principal.has(g.nome))
    .sort((a, b) => b.total - a.total)
    .slice(0, maxCards)
    .map((g) => {
      const pid = principal.get(g.nome)!;
      const ordenadas = [g.cands.find((c) => c.id === pid)!, ...g.cands.filter((c) => c.id !== pid && !usados.has(c.id))].slice(0, 4);
      const capas = ordenadas.map((c) => tamanhoTMDB(c.url, 'w780') || c.url);
      return { nome: g.nome, total: g.total, capas, capa: capas[0] };
    });
}
