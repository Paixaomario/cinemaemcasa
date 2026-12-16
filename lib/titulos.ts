const MINUSCULAS = new Set([
  'a', 'as', 'o', 'os', 'de', 'da', 'das', 'do', 'dos', 'e', 'em', 'no', 'na', 'nos', 'nas',
  'para', 'por', 'com', 'um', 'uma', 'ao', 'aos', 'à', 'às', 'ou', 'que'
]);
const SIGLAS = new Set(['tv', 'hbo', 'dc', 'ufc', 'bbb', 'hd', 'ia', 'eua', 'cia', 'fbi', 'cnn']);

/**
 * Padrão ÚNICO de escrita para nomes de seções/categorias:
 * "Iniciais Maiúsculas" (artigos e preposições em minúsculo), venha o
 * texto do banco como "O DINHEIRO IMPORTA", "o dinheiro importa" ou misto.
 */
export function formatarTituloSecao(texto: string | null | undefined): string {
  if (!texto) return '';
  return texto
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .split(' ')
    .map((palavra, i) => {
      if (/\d/.test(palavra)) return palavra; // "2026", "10", "4k"
      if (SIGLAS.has(palavra)) return palavra.toUpperCase();
      if (i > 0 && MINUSCULAS.has(palavra)) return palavra;
      return palavra.replace(/(^|[-'’(])(\p{L})/gu, (_m, pre: string, letra: string) => pre + letra.toUpperCase());
    })
    .join(' ');
}
