import { COOKIE_PERFIL_INFANTIL } from './kidsMode';

export interface PerfilAssistindo {
  id: string;
  nome: string;
  avatar: string;
  infantil: boolean;
  pin_hash?: string | null;
}

export const AVATARES: Record<string, { emoji: string; cor: string }> = {
  azul: { emoji: '🎬', cor: '#1D4E7A' },
  dourado: { emoji: '⭐', cor: '#8A6D1F' },
  vermelho: { emoji: '🍿', cor: '#8B2A2A' },
  verde: { emoji: '🌿', cor: '#2A6B45' },
  roxo: { emoji: '🎭', cor: '#5B3A8C' },
  laranja: { emoji: '🦊', cor: '#B5601E' },
  rosa: { emoji: '🦄', cor: '#A03A74' },
  kids: { emoji: '🧸', cor: '#2B7FA8' }
};

const CHAVE = 'perfil_ativo_v2';
const VALIDADE_MS = 12 * 60 * 60 * 1000; // volta a perguntar "Quem está assistindo?" depois de 12h

export function lerPerfilAtivo(): PerfilAssistindo | null {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return null;
    const { perfil, ate } = JSON.parse(bruto);
    if (!perfil || Date.now() > ate) return null;
    return perfil as PerfilAssistindo;
  } catch {
    return null;
  }
}

export function definirPerfilAtivo(perfil: PerfilAssistindo) {
  const { pin_hash: _pin, ...semPin } = perfil;
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ perfil: semPin, ate: Date.now() + VALIDADE_MS }));
  } catch {
    // sem armazenamento — o modo infantil continua pelo cookie
  }
  // O cookie é lido pelo SERVIDOR (Home filtra conteúdo adulto no modo infantil).
  document.cookie = `${COOKIE_PERFIL_INFANTIL}=${perfil.infantil};path=/;max-age=31536000`;
}

export function limparPerfilAtivo() {
  try {
    localStorage.removeItem(CHAVE);
  } catch {
    // ignora
  }
}

export async function hashPin(pin: string, perfilId: string): Promise<string> {
  const dados = new TextEncoder().encode(`${perfilId}:${pin}`);
  const h = await crypto.subtle.digest('SHA-256', dados);
  return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
