import { LOGO_OG } from './logoOg';
import { contemTermoAdulto } from './kidsMode';

// Cartões de compartilhamento (1200x630) — rodam no "edge" da Vercel; leem o catálogo direto pela API REST (chave anon, pública).
const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const CHAVE = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';

async function rest<T>(caminho: string): Promise<T[]> {
  try {
    const r = await fetch(`${URL_SB}/rest/v1/${caminho}`, { headers: { apikey: CHAVE, Authorization: `Bearer ${CHAVE}` } });
    return r.ok ? ((await r.json()) as T[]) : [];
  } catch { return []; }
}

export const tmdb = (u: string | null | undefined, t: string) => (u && u.includes('image.tmdb.org') ? u.replace(/\/t\/p\/(?:original|w\d+)\//, `/t/p/${t}/`) : u || '');

export interface DadosTitulo { titulo: string; sinopse: string; ano: number | null; generos: string; nota: number | null; poster: string; fundo: string; adulto: boolean; tipo: 'filme' | 'serie' }

export async function postersDoCatalogo(qtd = 24): Promise<string[]> {
  const l = await rest<{ poster: string }>(`cinema?select=poster&poster=not.is.null&order=rating.desc&limit=70`);
  const urls = l.map((x) => tmdb(x.poster, 'w185')).filter((u) => u.startsWith('http'));
  const dia = Math.floor(Date.now() / 86_400_000); // muda um pouco a cada dia, sem ser aleatório a cada visita (cache)
  return urls.map((u, i) => ({ u, k: (i * 7919 + dia * 31) % 997 })).sort((a, b) => a.k - b.k).slice(0, qtd).map((x) => x.u);
}

export async function dadosDoTitulo(tipo: string, id: string): Promise<DadosTitulo | null> {
  if (!/^\d+$/.test(id)) return null;
  if (tipo === 'filmes') {
    const [f] = await rest<any>(`cinema?select=titulo,description,year,category,genre,rating,poster,banner,backdrop&id=eq.${id}&limit=1`);
    if (!f) return null;
    return { tipo: 'filme', titulo: String(f.titulo || '').replace(/\s*\(?\b(19|20)\d{2}\)?\s*$/, '').trim() || f.titulo, sinopse: f.description || '', ano: f.year ?? null, generos: String(f.genre || f.category || '').replace(/[\[\]"]/g, '').split(/[,/]/).map((s) => s.trim()).filter(Boolean).slice(0, 2).join(' · '), nota: f.rating ?? null, poster: tmdb(f.poster, 'w500'), fundo: tmdb(f.backdrop || f.banner, 'w780'), adulto: contemTermoAdulto(f.category) || contemTermoAdulto(f.genre) };
  }
  if (tipo === 'series') {
    const [s] = await rest<any>(`series?select=titulo,descricao,ano,genero,rating,poster,capa,banner&id_n=eq.${id}&limit=1`);
    if (!s) return null;
    return { tipo: 'serie', titulo: s.titulo || '', sinopse: s.descricao || '', ano: s.ano ?? null, generos: String(s.genero || '').split(/[,/]/).map((x) => x.trim()).filter(Boolean).slice(0, 2).join(' · '), nota: s.rating ?? null, poster: tmdb(s.poster || s.capa, 'w500'), fundo: tmdb(s.banner, 'w780'), adulto: contemTermoAdulto(s.genero) };
  }
  return null;
}

const OURO = '#E8C97A';

export function cartaoSite(posters: string[]) {
  const cols = 8, linhas = 3;
  return (
    <div style={{ width: 1200, height: 630, display: 'flex', position: 'relative', background: '#05070a', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: -140, top: -150, width: 1500, height: 900, display: 'flex', flexWrap: 'wrap', gap: 14, transform: 'rotate(-9deg)', opacity: 0.62 }}>
        {posters.slice(0, cols * linhas).map((u, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={u} width={168} height={252} style={{ borderRadius: 10, objectFit: 'cover' }} alt="" />
        ))}
      </div>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', background: 'radial-gradient(circle at 12% 8%, rgba(29,78,122,.85) 0%, rgba(29,78,122,0) 52%)' }} />
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', background: 'radial-gradient(circle at 95% 105%, rgba(232,201,122,.35) 0%, rgba(232,201,122,0) 45%)' }} />
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', background: 'linear-gradient(90deg, rgba(0,0,0,.92) 0%, rgba(0,0,0,.78) 48%, rgba(0,0,0,.35) 100%)' }} />
      <div style={{ position: 'absolute', left: 70, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={LOGO_OG} width={300} alt="" style={{ marginBottom: 34 }} />
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 74, fontWeight: 800, lineHeight: 1.04, color: '#fff', letterSpacing: -1 }}>
          <div style={{ display: 'flex' }}>Seu cinema nas mãos</div>
          <div style={{ display: 'flex', color: OURO }}>ou em casa.</div>
        </div>
        <div style={{ display: 'flex', marginTop: 22, fontSize: 34, color: 'rgba(255,255,255,.82)' }}>Você escolhe! Filmes e séries em qualquer tela.</div>
      </div>
    </div>
  );
}

export function cartaoTitulo(d: DadosTitulo) {
  const sinopse = d.sinopse.length > 190 ? d.sinopse.slice(0, 187).replace(/\s+\S*$/, '') + '…' : d.sinopse;
  const meta = [d.ano ? String(d.ano) : '', d.generos, d.nota ? `Nota ${Number(d.nota).toFixed(1).replace('.', ',')}` : ''].filter(Boolean).join('   ·   ');
  return (
    <div style={{ width: 1200, height: 630, display: 'flex', position: 'relative', background: '#05070a', overflow: 'hidden' }}>
      {d.fundo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={d.fundo} width={1200} height={630} alt="" style={{ position: 'absolute', left: 0, top: 0, objectFit: 'cover', opacity: 0.5 }} />
      ) : null}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', background: 'linear-gradient(90deg, rgba(0,0,0,.96) 0%, rgba(0,0,0,.8) 55%, rgba(0,0,0,.55) 100%)' }} />
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', background: 'radial-gradient(circle at 0% 0%, rgba(29,78,122,.7) 0%, rgba(29,78,122,0) 50%)' }} />
      <div style={{ position: 'absolute', left: 70, top: 60, bottom: 60, display: 'flex', alignItems: 'center' }}>
        {d.poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={d.poster} width={340} height={510} alt="" style={{ borderRadius: 14, objectFit: 'cover', boxShadow: '0 20px 60px rgba(0,0,0,.8)' }} />
        ) : null}
        <div style={{ display: 'flex', flexDirection: 'column', marginLeft: 60, width: 660 }}>
          <div style={{ display: 'flex', fontSize: 26, color: OURO, marginBottom: 14 }}>{d.tipo === 'serie' ? 'SÉRIE' : 'FILME'}{meta ? `   ·   ${meta}` : ''}</div>
          <div style={{ display: 'flex', fontSize: d.titulo.length > 28 ? 52 : 66, fontWeight: 800, lineHeight: 1.05, color: '#fff' }}>{d.titulo.length > 60 ? d.titulo.slice(0, 57) + '…' : d.titulo}</div>
          {sinopse ? <div style={{ display: 'flex', marginTop: 22, fontSize: 27, lineHeight: 1.35, color: 'rgba(255,255,255,.8)' }}>{sinopse}</div> : null}
          <div style={{ display: 'flex', alignItems: 'center', marginTop: 34 }}>
            <div style={{ display: 'flex', alignItems: 'center', background: 'linear-gradient(180deg,#F6E3A8,#C9A24B)', color: '#000', fontSize: 28, fontWeight: 700, padding: '14px 30px', borderRadius: 12 }}>
              <svg width="22" height="24" viewBox="0 0 22 24" style={{ marginRight: 14 }}><path d="M2 1 L21 12 L2 23 Z" fill="#000" /></svg>
              Assistir no Cinema em Casa
            </div>
          </div>
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={LOGO_OG} width={170} alt="" style={{ position: 'absolute', right: 50, bottom: 36 }} />
    </div>
  );
}
