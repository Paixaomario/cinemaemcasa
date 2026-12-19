const DIAS_NOVO = 14;

/** true se o título foi adicionado há menos de 14 dias. */
export function ehNovo(criadoEm?: string | null, agora: number = Date.now()): boolean {
  if (!criadoEm) return false;
  const t = new Date(criadoEm).getTime();
  return !Number.isNaN(t) && agora - t >= 0 && agora - t < DIAS_NOVO * 86400000;
}
