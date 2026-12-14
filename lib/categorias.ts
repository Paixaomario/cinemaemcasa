// Categorias da página de Filmes.
//
// REGRA (definida pelo usuário):
//  - As categorias BASE abaixo mantêm exatamente esta ordem.
//  - Qualquer categoria NOVA que apareça no banco (ex: "Marvel") entra
//    depois das base, em ordem alfabética entre as novas, SEMPRE antes
//    de "Adulto".
//  - "Adulto" é sempre a última.
export const CATEGORIAS_BASE = [
  'Lançamento 2026',
  'Lançamento 2025',
  'Animação',
  'Comédia',
  'Ação',
  'Aventura',
  'Dorama',
  'Negritude',
  'Finanças',
  'Infantil',
  'Clássicos',
  'Crime',
  'Anime',
  'Romance',
  'Religioso',
  'Nacional',
  'Documentários',
  'Drama',
  'Família',
  'Musical',
  'Faroeste',
  'Ficção',
  'Policial',
  'Suspense',
  'Terror'
] as const;

export const CATEGORIA_ADULTO = 'Adulto';

export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();
}

/** Divide o campo `category` (vírgula, ponto e vírgula, barra ou pipe). */
export function partesDoCampo(campo: string | null | undefined): string[] {
  if (!campo) return [];
  return campo
    .split(/[,;/|]/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * Monta a lista final de categorias: base (ordem fixa) + novas do banco
 * (alfabético pt-BR) + "Adulto" por último. Sem duplicatas (ignora
 * acento/maiúsculas).
 */
export function construirListaCategorias(valoresDoBanco: (string | null | undefined)[]): string[] {
  const vistos = new Set<string>([...CATEGORIAS_BASE, CATEGORIA_ADULTO].map(normalizar));
  const novas: string[] = [];

  for (const campo of valoresDoBanco) {
    for (const parte of partesDoCampo(campo)) {
      const chave = normalizar(parte);
      if (!chave || vistos.has(chave)) continue;
      vistos.add(chave);
      novas.push(parte);
    }
  }

  novas.sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return [...CATEGORIAS_BASE, ...novas, CATEGORIA_ADULTO];
}

/**
 * Categorias de um título, conferidas contra a lista válida (base +
 * novas). O que não estiver na lista é ignorado.
 */
export function categoriasDoTitulo(campoCategory: string | null, listaValida: readonly string[]): string[] {
  const encontradas: string[] = [];
  for (const parte of partesDoCampo(campoCategory)) {
    const alvo = listaValida.find((c) => normalizar(c) === normalizar(parte));
    if (alvo && !encontradas.includes(alvo)) encontradas.push(alvo);
  }
  return encontradas;
}

// Compatibilidade: lista fixa (base + Adulto) usada onde não há banco.
export const CATEGORIAS_FILMES = [...CATEGORIAS_BASE, CATEGORIA_ADULTO] as const;
