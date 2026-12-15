/**
 * Remove um ano solto (4 dígitos, 1900-2099) do FINAL do título de
 * exibição — ex: "Velozes e Furiosos Hobbs e Shaw 2019" vira "Velozes
 * e Furiosos Hobbs e Shaw". Mantém números de sequência (1, 2, 3...)
 * intactos, já que esses fazem parte do nome de verdade.
 *
 * Exceção importante: se o título INTEIRO for só o ano (ex: um filme
 * chamado literalmente "1917" ou "2012"), mantém como está — nesse
 * caso o ano NÃO é uma sobra de importação, é o nome do filme.
 */
export function limparTituloExibicao(titulo: string): string {
  const somenteAno = /^\d{4}$/;
  if (somenteAno.test(titulo.trim())) return titulo;

  const comAnoNoFinal = /\s+(19|20)\d{2}$/;
  return titulo.replace(comAnoNoFinal, '').trim();
}

const TAMANHOS_TMDB = ['w92', 'w154', 'w185', 'w342', 'w500', 'w780'];

/**
 * Reforça a qualidade de uma imagem do TMDB pedindo o tamanho maior
 * direto na URL (o TMDB aceita qualquer tamanho válido pra qualquer
 * imagem, então isso funciona mesmo pra URLs já salvas no banco em
 * resolução menor, tipo w500 — vira "original", tipicamente acima de
 * 1080p de largura). Não afeta imagens de outros domínios.
 */
/**
 * Troca o tamanho de uma imagem do TMDB (qualquer tamanho, inclusive
 * "original") pelo tamanho pedido. As capas das linhas usam w500 (a
 * capa na tela tem ~220px; "original" pesava vários MB por capa e era
 * a causa das imagens demorarem a aparecer).
 */
export function tamanhoTMDB(url: string | null | undefined, tamanho: string): string | null {
  if (!url) return null;
  if (!url.includes('image.tmdb.org')) return url;
  return url.replace(/\/t\/p\/(?:original|w\d+)\//, `/t/p/${tamanho}/`);
}

export function qualidadeMaximaTMDB(url: string | null | undefined): string | null {
  if (!url) return null;
  if (!url.includes('image.tmdb.org')) return url;

  for (const tamanho of TAMANHOS_TMDB) {
    if (url.includes(`/t/p/${tamanho}/`)) {
      return url.replace(`/t/p/${tamanho}/`, '/t/p/original/');
    }
  }
  return url;
}
