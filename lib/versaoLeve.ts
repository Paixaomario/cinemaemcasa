import { cookies } from 'next/headers';
import { supabasePublic } from './supabase/server';

export const COOKIE_QUALIDADE = 'cec_qualidade'; // 'media' (720p) | 'economica' (480p) | 'minima' (leve/360p)

type Nivel = '720p' | '480p' | 'leve';
const ORDEM: Nivel[] = ['720p', '480p', 'leve'];
const PEDIDO: Record<string, Nivel> = { media: '720p', economica: '480p', minima: 'leve' };

/**
 * Escolhe o arquivo de vídeo: a versão pedida pelo aparelho (720p / 480p / leve) se ela existir no Archive.org,
 * a mais próxima disponível se não existir exatamente aquela, ou o original. Qualquer falha cai no original.
 */
export async function escolherFonte(tipo: 'filme' | 'episodio', id: number | string, original: string | null): Promise<{ src: string | null; temLeve: boolean; usandoLeve: boolean }> {
  if (!original) return { src: original, temLeve: false, usandoLeve: false };
  try {
    const { data } = await supabasePublic.from('video_variantes').select('nivel,url_leve').eq('tipo', tipo).eq('content_id', id);
    const porNivel = new Map<string, string>((data || []).map((r: any) => [r.nivel as string, r.url_leve as string]));
    if (!porNivel.size) return { src: original, temLeve: false, usandoLeve: false };
    const pedido = PEDIDO[cookies().get(COOKIE_QUALIDADE)?.value || ''];
    if (!pedido) return { src: original, temLeve: true, usandoLeve: false };
    const i = ORDEM.indexOf(pedido);
    const proximos = [...ORDEM].sort((a, b) => Math.abs(ORDEM.indexOf(a) - i) - Math.abs(ORDEM.indexOf(b) - i));
    const nivel = proximos.find((n) => porNivel.has(n));
    return nivel ? { src: porNivel.get(nivel)!, temLeve: true, usandoLeve: true } : { src: original, temLeve: true, usandoLeve: false };
  } catch {
    return { src: original, temLeve: false, usandoLeve: false };
  }
}
