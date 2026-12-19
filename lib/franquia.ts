import { chaveFranquia } from './top10';

/** Remove títulos da mesma franquia (mantém o primeiro) e os já usados em `usadas`. */
export function unicosPorFranquia<T extends { titulo?: string | null }>(itens: T[], usadas: Set<string>, max: number): T[] {
  const saida: T[] = [];
  for (const it of itens) {
    const k = chaveFranquia(it.titulo || "");
    if (!k || usadas.has(k)) continue;
    usadas.add(k);
    saida.push(it);
    if (saida.length >= max) break;
  }
  return saida;
}
