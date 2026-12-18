import { cookies } from 'next/headers';

/** Id do perfil ativo lido do cookie (servidor). 'conta' se não houver. */
export function perfilIdServidor(): string {
  return cookies().get('perfil_ativo_id')?.value || 'conta';
}
