// Regras do "nome de usuário" (entrar com usuário OU e-mail). Usado no servidor e no navegador.
export const DOMINIO_USUARIO = 'usuario.cinemaemcasa.app'; // e-mail interno de quem cria conta só com usuário (nunca recebe mensagens)
const RESERVADOS = ['admin', 'administrador', 'root', 'suporte', 'sistema', 'cinema', 'cinemaemcasa', 'teste', 'null', 'undefined'];

export const ehEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/** Normaliza: minúsculas, sem espaços nas pontas. */
export const normalizarUsuario = (v: string) => v.trim().toLowerCase();

/** null = válido; texto = motivo (em português) */
export function erroDeUsuario(v: string): string | null {
  const u = normalizarUsuario(v);
  if (u.length < 3) return 'Use pelo menos 3 caracteres.';
  if (u.length > 20) return 'Use no máximo 20 caracteres.';
  if (!/^[a-z0-9._]+$/.test(u)) return 'Use só letras, números, ponto ou _ (sem espaços e acentos).';
  if (/^[._]|[._]$/.test(u)) return 'Não pode começar nem terminar com ponto ou _.';
  if (RESERVADOS.includes(u)) return 'Este nome não está disponível.';
  return null;
}

export const emailInterno = (usuario: string) => `${normalizarUsuario(usuario)}@${DOMINIO_USUARIO}`;
