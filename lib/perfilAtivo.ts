import { COOKIE_PERFIL_INFANTIL, COOKIE_FILTRO_ADULTO } from './kidsMode';

export interface PerfilAssistindo {
  id: string;
  nome: string;
  avatar: string;
  infantil: boolean;
  pin_hash?: string | null;
  foto?: string | null; // foto da galeria (JPEG 192x192 em base64)
  maturidade?: 'adulto' | 'adolescente' | null; // adolescente = esconde terror/crime/adulto
  idioma_legenda?: string | null; // 'off' | 'pt' | 'en' | 'es'
  idioma_audio?: string | null; // 'auto' | 'pt' | 'en' | 'es'
  autoplay?: boolean | null; // toca o próximo episódio sozinho
  limite_minutos?: number | null; // limite diário de tela (perfil infantil)
  horario_ate?: number | null; // hora (0-23) a partir da qual o perfil infantil não assiste mais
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
const VALIDADE_CURTA_MS = 12 * 60 * 60 * 1000; // sem "Manter conectado": pergunta de novo após 12h
const VALIDADE_LONGA_MS = 60 * 24 * 60 * 60 * 1000; // com "Manter conectado": lembra o perfil por 60 dias

function validadeMs() {
  try {
    return localStorage.getItem('manter_logado') === '0' ? VALIDADE_CURTA_MS : VALIDADE_LONGA_MS;
  } catch {
    return VALIDADE_CURTA_MS;
  }
}

/** Id do perfil ativo no navegador ('conta' se nenhum). */
export function perfilIdAtual(): string {
  return lerPerfilAtivo()?.id || 'conta';
}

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
    localStorage.setItem(CHAVE, JSON.stringify({ perfil: semPin, ate: Date.now() + validadeMs() }));
  } catch {
    // sem armazenamento — o modo infantil continua pelo cookie
  }
  // O cookie é lido pelo SERVIDOR (Home filtra conteúdo adulto no modo infantil).
  document.cookie = `${COOKIE_PERFIL_INFANTIL}=${perfil.infantil};path=/;max-age=31536000`;
  document.cookie = `${COOKIE_FILTRO_ADULTO}=${!!perfil.infantil || perfil.maturidade === 'adolescente'};path=/;max-age=31536000`;
  document.cookie = `perfil_ativo_id=${perfil.id};path=/;max-age=31536000`;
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
