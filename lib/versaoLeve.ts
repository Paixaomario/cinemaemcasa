import { cookies } from 'next/headers';
import { supabasePublic } from './supabase/server';

export const COOKIE_QUALIDADE = 'cec_qualidade'; // 'economica' = usar a versão leve quando existir

/**
 * Escolhe o arquivo de vídeo: a versão leve (se o aparelho pediu "qualidade econômica" e ela existir no Archive.org)
 * ou o original. Qualquer falha cai no original — nunca impede de assistir.
 */
export async function escolherFonte(tipo: 'filme' | 'episodio', id: number | string, original: string | null): Promise<{ src: string | null; temLeve: boolean; usandoLeve: boolean }> {
  if (!original) return { src: original, temLeve: false, usandoLeve: false };
  try {
    const { data } = await supabasePublic.from('video_variantes').select('url_leve').eq('tipo', tipo).eq('content_id', id).maybeSingle();
    const leve = data?.url_leve as string | undefined;
    if (!leve) return { src: original, temLeve: false, usandoLeve: false };
    const quer = cookies().get(COOKIE_QUALIDADE)?.value === 'economica';
    return { src: quer ? leve : original, temLeve: true, usandoLeve: quer };
  } catch {
    return { src: original, temLeve: false, usandoLeve: false };
  }
}
