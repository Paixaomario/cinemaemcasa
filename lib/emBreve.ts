const CHAVE = 'em_breve_v1';
export interface EmBreveIds { filmes: Set<number>; series: Set<number> }
let promessa: Promise<EmBreveIds> | null = null;

/** Títulos sem vídeo no momento. UMA consulta por sessão (cache de 10 min no navegador), compartilhada por todas as capas. */
export function titulosEmBreve(): Promise<EmBreveIds> {
  if (promessa) return promessa;
  promessa = (async () => {
    const vazio: EmBreveIds = { filmes: new Set(), series: new Set() };
    try {
      const bruto = sessionStorage.getItem(CHAVE);
      if (bruto) {
        const { ate, filmes, series } = JSON.parse(bruto);
        if (Date.now() < ate) return { filmes: new Set<number>(filmes), series: new Set<number>(series) };
      }
    } catch { /* sem cache */ }
    try {
      const r = await fetch('/api/em-breve', { credentials: 'same-origin' });
      if (!r.ok) return vazio;
      const d = await r.json();
      try { sessionStorage.setItem(CHAVE, JSON.stringify({ ate: Date.now() + 10 * 60000, filmes: d.filmes || [], series: d.series || [] })); } catch { /* ignora */ }
      return { filmes: new Set<number>(d.filmes || []), series: new Set<number>(d.series || []) };
    } catch {
      return vazio;
    }
  })();
  return promessa;
}
