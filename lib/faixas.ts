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

export interface FaixaPlayer {
  label?: string;
  srclang?: string;
  lang?: string;
  src?: string;
  url?: string;
}

/**
 * Entrega ao Player SEMPRE uma lista (o Player faz .map e quebra com objeto).
 * Uploads novos gravam legendas como objeto {"pt": "url"} ou {}; os antigos, como lista.
 */
export function listaParaPlayer(bruto: unknown): FaixaPlayer[] {
  if (!bruto) return [];
  if (Array.isArray(bruto)) return bruto.filter((x) => x && typeof x === 'object') as FaixaPlayer[];
  if (typeof bruto === 'object') {
    return Object.entries(bruto as Record<string, unknown>)
      .filter(([, v]) => typeof v === 'string' && v)
      .map(([k, v]) => ({ label: nomeIdioma(k), srclang: k.toLowerCase(), lang: k.toLowerCase(), url: v as string }));
  }
  return [];
}

/** Link de PÁGINA do archive.org (/details/...arquivo.mp4) não toca; o arquivo está em /download/. */
export function corrigirUrlArchive(url: string | null | undefined): string | null {
  if (!url) return null;
  return /archive\.org\/details\/[^/]+\/.+\.(mp4|m4v|webm)$/i.test(url) ? url.replace('/details/', '/download/') : url;
}
