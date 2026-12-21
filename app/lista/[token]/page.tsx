import { createClient } from '@supabase/supabase-js';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

// Lista compartilhada por link (somente leitura). Exige estar logado (porteiro do sistema).
export default async function ListaCompartilhadaPage({ params }: { params: { token: string } }) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave || !/^[0-9a-f-]{36}$/i.test(params.token)) return <p className="p-8 text-white/70">Link inválido.</p>;
  const db = createClient(url, chave, { auth: { persistSession: false } });
  const { data: lk } = await db.from('listas_compartilhadas').select('user_id,perfil_id').eq('token', params.token).maybeSingle();
  if (!lk) return <p className="p-8 text-white/70">Esta lista não existe mais.</p>;
  const { data: itens } = await db.from('lista_perfil').select('content_id,content_type').eq('user_id', lk.user_id).eq('perfil_id', lk.perfil_id).order('created_at', { ascending: false }).limit(200);
  const idsF = (itens || []).filter((i: any) => i.content_type !== 'series').map((i: any) => i.content_id);
  const idsS = (itens || []).filter((i: any) => i.content_type === 'series').map((i: any) => i.content_id);
  const [f, s] = await Promise.all([
    idsF.length ? db.from('cinema').select('id,titulo,poster,banner,year').in('id', idsF) : Promise.resolve({ data: [] as any[] }),
    idsS.length ? db.from('series').select('id_n,titulo,poster,capa,ano').in('id_n', idsS) : Promise.resolve({ data: [] as any[] })
  ]);
  const cartas = [
    ...(f.data || []).map((x: any) => ({ k: `f${x.id}`, href: `/filmes/${x.id}`, titulo: x.titulo, img: x.poster || x.banner })),
    ...(s.data || []).map((x: any) => ({ k: `s${x.id_n}`, href: `/series/${x.id_n}`, titulo: x.titulo, img: x.poster || x.capa }))
  ];
  return (
    <div className="px-4 md:px-8 pt-10 pb-28">
      <h1 className="text-[clamp(1.5rem,2.4vw,3rem)] font-heading font-bold mb-1">Uma lista para você</h1>
      <p className="text-white/60 mb-5">{cartas.length} título(s) escolhidos por alguém da casa.</p>
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
        {cartas.map((c) => (
          <Link key={c.k} href={c.href} className="focusable block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {c.img ? <img src={c.img} alt={c.titulo} loading="lazy" className="w-full aspect-[2/3] object-cover rounded-card" /> : <div className="w-full aspect-[2/3] bg-card rounded-card flex items-center justify-center p-2 text-center">{c.titulo}</div>}
            <p className="text-[0.875rem] mt-1 truncate">{c.titulo}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
