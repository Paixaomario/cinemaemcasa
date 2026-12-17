export interface Faixa {
  lang: string;
  url?: string;
}

const NOMES: Record<string, string> = {
  pt: 'Português',
  'pt-br': 'Português',
  ptbr: 'Português',
  en: 'Inglês',
  es: 'Espanhol',
  fr: 'Francês',
  de: 'Alemão',
  it: 'Italiano',
  ja: 'Japonês'
};

/**
 * Aceita os formatos que existem no banco: lista [{lang,url}], objeto
 * {"pt":"https://...vtt"}, objeto vazio {} ou nulo — e devolve sempre
 * uma lista [{lang,url}] (vazia se não houver nada).
 */
export function normalizarFaixas(bruto: unknown): Faixa[] {
  if (!bruto) return [];
  if (Array.isArray(bruto)) {
    return bruto
      .filter((x) => x && typeof x === 'object' && (x as Faixa).lang)
      .map((x) => ({ lang: nomeIdioma(String((x as Faixa).lang)), url: (x as Faixa).url }));
  }
  if (typeof bruto === 'object') {
    return Object.entries(bruto as Record<string, unknown>)
      .filter(([, v]) => typeof v === 'string' && v)
      .map(([k, v]) => ({ lang: nomeIdioma(k), url: v as string }));
  }
  return [];
}

function nomeIdioma(l: string) {
  return NOMES[l.toLowerCase()] || l;
}
