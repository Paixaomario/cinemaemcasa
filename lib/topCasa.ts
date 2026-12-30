import { supabasePublic, supabaseServer } from './supabase/server';
import { COLS_CINEMA_LISTA, COLS_SERIE_LISTA } from './colunas';
import { filmeParaItem } from './homeExtras';
import { limparTituloExibicao, tamanhoTMDB } from './exibicao';
import type { ItemTop10 } from './top10';

/** "Top 10 na sua casa": o que mais foi assistido por todas as contas nos últimos 30 dias (só títulos que existem no banco). */
export async function getTopCasa(): Promise<ItemTop10[]> {
  const { data, error } = await supabaseServer.rpc('top_casa', { dias: 30 });
  if (error || !data) return [];
  const linhas = data as { content_id: string; pessoas: number | string }[];
  const filmes = new Map<number, number>();
  const eps = new Map<number, number>();
  for (const l of linhas) {
    const n = Number(l.content_id);
    if (!n) continue;
    (n > 0 ? filmes : eps).set(Math.abs(n), Number(l.pessoas));
  }
  const [rf, re] = await Promise.all([
    filmes.size ? supabasePublic.from('cinema').select(COLS_CINEMA_LISTA).in('id', Array.from(filmes.keys())) : Promise.resolve({ data: [] as any[] }),
    eps.size ? supabasePublic.from('episodios').select('id_n, temporadas(serie_id)').in('id_n', Array.from(eps.keys())) : Promise.resolve({ data: [] as any[] })
  ]);
  const pontos = new Map<string, number>();
  const itens = new Map<string, Omit<ItemTop10, 'posicao'>>();
  for (const f of (rf.data || []) as any[]) {
    itens.set(`m${f.id}`, filmeParaItem(f));
    pontos.set(`m${f.id}`, filmes.get(f.id) || 0);
  }
  const serieDe = new Map<number, number>();
  for (const e of (re.data || []) as any[]) {
    const sid = e?.temporadas?.serie_id;
    if (!sid) continue;
    serieDe.set(sid, (serieDe.get(sid) || 0) + (eps.get(e.id_n) || 0));
  }
  if (serieDe.size) {
    const { data: ss } = await supabasePublic.from('series').select(COLS_SERIE_LISTA).in('id_n', Array.from(serieDe.keys()));
    for (const s of (ss || []) as any[]) {
      itens.set(`s${s.id_n}`, {
        id: s.id_n, href: `/series/${s.id_n}`, titulo: limparTituloExibicao(s.titulo || ''),
        poster: tamanhoTMDB(s.poster || s.capa, 'w500'), fundo: tamanhoTMDB(s.banner, 'w1280'),
        ano: s.ano ?? null, rating: s.rating ?? null, trailer: s.trailer ?? null, duracao: s.tmdb_runtime ?? null,
        descricao: s.descricao ?? null, tmdbId: s.tmdb_id ?? null, tipo: 'series', categoria: s.genero ?? null
      });
      pontos.set(`s${s.id_n}`, serieDe.get(s.id_n) || 0);
    }
  }
  return Array.from(itens.entries())
    .sort((a, b) => (pontos.get(b[0]) || 0) - (pontos.get(a[0]) || 0))
    .slice(0, 10)
    .map(([k, it], i) => ({ ...it, posicao: i + 1, vistoPor: pontos.get(k) || undefined }));
}
