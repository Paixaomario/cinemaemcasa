// Limite de tentativas de login/PIN neste aparelho (freio contra adivinhação).
// 5 erros = espera 30 s; 8 = 5 min; 12 ou mais = 30 min. Zera ao acertar.
// (O Supabase também limita tentativas de login no servidor.)
interface Estado { n: number; ate: number }
const chave = (c: string) => `tentativas_${c}`;

function ler(c: string): Estado {
  try { return JSON.parse(localStorage.getItem(chave(c)) || '') as Estado; } catch { return { n: 0, ate: 0 }; }
}

/** Segundos que ainda faltam para poder tentar de novo (0 = liberado). */
export function segundosDeEspera(c: string): number {
  return Math.max(0, Math.ceil((ler(c).ate - Date.now()) / 1000));
}

export function registrarFalha(c: string): number {
  const e = ler(c);
  const n = (e.n || 0) + 1;
  const espera = n >= 12 ? 30 * 60 : n >= 8 ? 5 * 60 : n >= 5 ? 30 : 0;
  try { localStorage.setItem(chave(c), JSON.stringify({ n, ate: Date.now() + espera * 1000 })); } catch { /* sem armazenamento */ }
  return espera;
}

export function zerarTentativas(c: string) {
  try { localStorage.removeItem(chave(c)); } catch { /* ok */ }
}

export function textoEspera(seg: number): string {
  return seg >= 60 ? `${Math.ceil(seg / 60)} min` : `${seg} s`;
}
