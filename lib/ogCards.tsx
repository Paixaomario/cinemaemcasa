import { LOGO_OG } from './logoOg';
import { contemTermoAdulto } from './kidsMode';

// Cartões de compartilhamento (1200x630) — rodam no "edge" da Vercel; leem o catálogo direto pela API REST (chave anon, pública).
const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const CHAVE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';

async function rest<T>(caminho: string): Promise<T[]> {
  try {
    const r = await fetch(`${URL_SB}/rest/v1/${caminho}`, { headers: { apikey: CHAVE, Authorization: `Bearer ${CHAVE}` }, signal: AbortSignal.timeout(3500) });
    return r.ok ? ((await r.json()) as T[]) : [];
  } catch { return []; }
}

export const tmdb = (u: string | null | undefined, t: string) => (u && u.includes('image.tmdb.org') ? u.replace(/\/t\/p\/(?:original|w\d+)\//, `/t/p/${t}/`) : u || '');

export interface DadosTitulo { titulo: string; sinopse: string; ano: number | null; generos: string; nota: number | null; poster: string; fundo: string; adulto: boolean; tipo: 'filme' | 'serie' }

export async function postersDoCatalogo(qtd = 14): Promise<string[]> {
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

/** Cartões em tamanho reduzido (720x378): o WhatsApp descarta imagens grandes (acima de ~300 KB). Todas as medidas passam por E(). */
export const ESCALA_OG = 0.6;
export const LARGURA_OG = 720, ALTURA_OG = 378;
const E = (n: number) => Math.round(n * ESCALA_OG);
export const reduzido = (el: React.ReactElement) => el; // já desenhado no tamanho final

export function cartaoSite(posters: string[]) {
  const cols = 7, linhas = 2;
  return (
    <div style={{ width: LARGURA_OG, height: ALTURA_OG, display: 'flex', position: 'relative', background: '#05070a', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: E(-140), top: E(-40), width: E(1500), height: E(900), display: 'flex', flexWrap: 'wrap', gap: E(14), transform: 'rotate(-9deg)', opacity: 0.62 }}>
        {posters.slice(0, cols * linhas).map((u, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={u} width={E(168)} height={E(252)} style={{ borderRadius: E(10), objectFit: 'cover' }} alt="" />
        ))}
      </div>
      <div style={{ position: 'absolute', top: E(0), left: E(0), right: E(0), bottom: E(0), display: 'flex', background: 'radial-gradient(circle at 12% 8%, rgba(29,78,122,.85) 0%, rgba(29,78,122,0) 52%)' }} />
      <div style={{ position: 'absolute', top: E(0), left: E(0), right: E(0), bottom: E(0), display: 'flex', background: 'radial-gradient(circle at 95% 105%, rgba(232,201,122,.35) 0%, rgba(232,201,122,0) 45%)' }} />
      <div style={{ position: 'absolute', top: E(0), left: E(0), right: E(0), bottom: E(0), display: 'flex', background: 'linear-gradient(90deg, rgba(0,0,0,.92) 0%, rgba(0,0,0,.78) 48%, rgba(0,0,0,.35) 100%)' }} />
      <div style={{ position: 'absolute', left: E(70), top: E(0), bottom: E(0), display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={LOGO_OG} width={E(300)} alt="" style={{ marginBottom: E(34) }} />
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: E(74), fontWeight: 800, lineHeight: 1.04, color: '#fff', letterSpacing: E(-1) }}>
          <div style={{ display: 'flex' }}>Seu cinema nas mãos</div>
          <div style={{ display: 'flex', color: OURO }}>ou em casa.</div>
        </div>
        <div style={{ display: 'flex', marginTop: E(22), fontSize: E(34), color: 'rgba(255,255,255,.82)' }}>Você escolhe! Filmes e séries em qualquer tela.</div>
      </div>
    </div>
  );
}

export function cartaoTitulo(d: DadosTitulo) {
  const sinopse = d.sinopse.length > 190 ? d.sinopse.slice(0, 187).replace(/\s+\S*$/, '') + '…' : d.sinopse;
  const meta = [d.ano ? String(d.ano) : '', d.generos, d.nota ? `Nota ${Number(d.nota).toFixed(1).replace('.', ',')}` : ''].filter(Boolean).join('   ·   ');
  return (
    <div style={{ width: LARGURA_OG, height: ALTURA_OG, display: 'flex', position: 'relative', background: '#05070a', overflow: 'hidden' }}>
      {false && d.fundo ? ( /* foto de fundo desligada: deixa o PNG leve (WhatsApp descarta imagens grandes) */
        // eslint-disable-next-line @next/next/no-img-element
        <img src={d.fundo} width={LARGURA_OG} height={ALTURA_OG} alt="" style={{ position: 'absolute', left: E(0), top: E(0), objectFit: 'cover', opacity: 0.5 }} />
      ) : null}
      <div style={{ position: 'absolute', top: E(0), left: E(0), right: E(0), bottom: E(0), display: 'flex', background: 'linear-gradient(90deg, rgba(0,0,0,.96) 0%, rgba(0,0,0,.8) 55%, rgba(0,0,0,.55) 100%)' }} />
      <div style={{ position: 'absolute', top: E(0), left: E(0), right: E(0), bottom: E(0), display: 'flex', background: 'radial-gradient(circle at 0% 0%, rgba(29,78,122,.7) 0%, rgba(29,78,122,0) 50%)' }} />
      <div style={{ position: 'absolute', left: E(70), top: E(60), bottom: E(60), display: 'flex', alignItems: 'center' }}>
        {d.poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={d.poster} width={E(340)} height={E(510)} alt="" style={{ borderRadius: E(14), objectFit: 'cover', boxShadow: `0 ${E(20)}px ${E(60)}px rgba(0,0,0,.8)` }} />
        ) : null}
        <div style={{ display: 'flex', flexDirection: 'column', marginLeft: E(60), width: E(660) }}>
          <div style={{ display: 'flex', fontSize: E(26), color: OURO, marginBottom: E(14) }}>{d.tipo === 'serie' ? 'SÉRIE' : 'FILME'}{meta ? `   ·   ${meta}` : ''}</div>
          <div style={{ display: 'flex', fontSize: E(d.titulo.length > 28 ? 52 : 66), fontWeight: 800, lineHeight: 1.05, color: '#fff' }}>{d.titulo.length > 60 ? d.titulo.slice(0, 57) + '…' : d.titulo}</div>
          {sinopse ? <div style={{ display: 'flex', marginTop: E(22), fontSize: E(27), lineHeight: 1.35, color: 'rgba(255,255,255,.8)' }}>{sinopse}</div> : null}
          <div style={{ display: 'flex', alignItems: 'center', marginTop: E(34) }}>
            <div style={{ display: 'flex', alignItems: 'center', background: 'linear-gradient(180deg,#F6E3A8,#C9A24B)', color: '#000', fontSize: E(28), fontWeight: 700, padding: `${E(14)}px ${E(30)}px`, borderRadius: E(12) }}>
              <svg width={E(22)} height={E(24)} viewBox="0 0 22 24" style={{ marginRight: E(14) }}><path d="M2 1 L21 12 L2 23 Z" fill="#000" /></svg>
              Assistir no Cinema em Casa
            </div>
          </div>
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={LOGO_OG} width={E(170)} alt="" style={{ position: 'absolute', right: E(50), bottom: E(36) }} />
    </div>
  );
}
