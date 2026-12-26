import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { supabasePublic } from '@/lib/supabase/server';
import { contemTermoAdulto } from '@/lib/kidsMode';
import { DESCRICAO_SITE, SITE_URL } from '@/lib/siteUrl';

export const revalidate = 3600;

// Página mínima servida SÓ aos robôs de prévia (WhatsApp, Telegram, Facebook, X, Discord...) no lugar de /filmes/ID ou /series/ID
// (o middleware troca). Gente de verdade nunca vê esta página: ela abre o título normal.
async function carregar(tipo: string, id: string) {
  if (!/^\d+$/.test(id)) return null;
  if (tipo === 'filmes') {
    const { data } = await supabasePublic.from('cinema').select('titulo,description,year,category,genre').eq('id', id).maybeSingle();
    return data ? { titulo: String(data.titulo), texto: String(data.description || ''), ano: data.year as number | null, adulto: contemTermoAdulto(data.category) || contemTermoAdulto(data.genre) } : null;
  }
  if (tipo === 'series') {
    const { data } = await supabasePublic.from('series').select('titulo,descricao,ano,genero').eq('id_n', id).maybeSingle();
    return data ? { titulo: String(data.titulo), texto: String(data.descricao || ''), ano: data.ano as number | null, adulto: contemTermoAdulto(data.genero) } : null;
  }
  return null;
}

export async function generateMetadata({ params }: { params: { tipo: string; id: string } }): Promise<Metadata> {
  const d = await carregar(params.tipo, params.id);
  const imagem = `${SITE_URL}/api/og/titulo?v=2&tipo=${encodeURIComponent(params.tipo)}&id=${encodeURIComponent(params.id)}`;
  const url = `${SITE_URL}/${params.tipo}/${params.id}`;
  if (!d || d.adulto) {
    return { title: 'Cinema em Casa', description: DESCRICAO_SITE, openGraph: { title: 'Cinema em Casa', description: DESCRICAO_SITE, url: SITE_URL, siteName: 'Cinema em Casa', locale: 'pt_BR', type: 'website', images: [{ url: imagem, width: 720, height: 378 }] }, twitter: { card: 'summary_large_image', images: [imagem] } };
  }
  const titulo = `${d.titulo}${d.ano ? ` (${d.ano})` : ''} · Cinema em Casa`;
  const desc = (d.texto ? d.texto.slice(0, 180).replace(/\s+\S*$/, '') + (d.texto.length > 180 ? '…' : '') : 'Assista no Cinema em Casa.');
  return {
    title: titulo,
    description: desc,
    openGraph: { title: titulo, description: desc, url, siteName: 'Cinema em Casa', locale: 'pt_BR', type: params.tipo === 'series' ? 'video.tv_show' : 'video.movie', images: [{ url: imagem, width: 720, height: 378, alt: d.titulo }] },
    twitter: { card: 'summary_large_image', title: titulo, description: desc, images: [imagem] }
  };
}

export default async function Compartilhar({ params }: { params: { tipo: string; id: string } }) {
  const d = await carregar(params.tipo, params.id);
  if (!d) notFound();
  return (
    <main style={{ padding: 24, textAlign: 'center' }}>
      <h1>{d.adulto ? 'Cinema em Casa' : d.titulo}</h1>
      <p><a href={`${SITE_URL}/${params.tipo}/${params.id}`}>Abrir no Cinema em Casa</a></p>
    </main>
  );
}
