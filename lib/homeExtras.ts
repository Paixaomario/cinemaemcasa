import { unicosPorFranquia } from './franquia';
import { chaveFranquia } from './top10';
import { COLS_CINEMA_LISTA, COLS_SERIE_LISTA } from './colunas';
import { unstable_cache } from 'next/cache';
import { supabasePublic, supabaseServer } from './supabase/server';
import { contemTermoAdulto } from './kidsMode';

// Só conteúdo explicitamente adulto (+18). Terror/crime/policial são filtrados apenas nos perfis infantil/adolescente.
const explicitamenteAdulto = (t: string | null | undefined) => /adulto|\+18|adult/i.test(t || '');
import { tmdbFetch } from './tmdb';
import { limparTituloExibicao, tamanhoTMDB } from './exibicao';
import type { ItemTop10 } from './top10';

type Linha = Record<string, any>;

function mesAtualBrasilia(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).slice(0, 7); // AAAA-MM
}

function semente(texto: string): () => number {
  let h = 1779033703;
  for (let i = 0; i < texto.length; i++) {
    h = Math.imul(h ^ texto.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

export function filmeParaItem(f: Linha) {
  return {
    id: f.id as number,
    href: `/filmes/${f.id}`,
    titulo: limparTituloExibicao(f.titulo || ''),
    poster: tamanhoTMDB(f.poster || f.banner, 'w500'),
    fundo: tamanhoTMDB(f.backdrop || f.banner, 'w1280'),
    ano: (f.year ?? null) as number | null,
    rating: (f.rating ?? null) as number | null,
    trailer: (f.trailer ?? null) as string | null,
    duracao: (f.duration ?? null) as string | null,
    descricao: (f.description ?? null) as string | null,
    tmdbId: (f.tmdb_id ?? null) as number | null,
    tipo: 'movie' as const,
    categoria: (f.category || f.genre || null) as string | null
  };
}

/**
 * Top 10 Filmes do Cinema em Casa: só filmes do SEU banco. Sorteia 10
 * entre os 300 mais bem avaliados, com semente = mês (AAAA-MM): o
 * resultado é o mesmo o mês inteiro e muda sozinho no mês seguinte.
 */
async function montarTop10Mensal(mes: string): Promise<ItemTop10[]> {
  const { data } = await supabasePublic
    .from('cinema')
    .select(COLS_CINEMA_LISTA)
    .eq('type', 'movie')
    .not('rating', 'is', null)
    .not('poster', 'is', null)
    .order('rating', { ascending: false })
    .limit(300);
  const pool = ((data || []) as Linha[]).filter((f) => !explicitamenteAdulto(f.category) && !explicitamenteAdulto(f.genre));
  const rand = semente(`cinema-em-casa-${mes}`);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool
    .slice(0, 10)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    .map((f, i) => ({ ...filmeParaItem(f), posicao: i + 1 }));
}

export function getTop10Mensal(): Promise<ItemTop10[]> {
  const mes = mesAtualBrasilia();
  return unstable_cache(() => montarTop10Mensal(mes), ['top10-cinema-mensal', mes], {
    revalidate: 60 * 60 * 24 * 32
  })();
}

/**
 * Recém chegados: filmes (e séries, se a tabela tiver created_at)
 * cadastrados nos últimos 7 dias, do mais novo para o mais velho,
 * no máximo 8 — quando entra um novo, o mais velho sai.
 */
async function montarRecemChegados() {
  const limite = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const [rf, rs, re, rUlt] = await Promise.all([
    supabasePublic
      .from('cinema')
      .select(COLS_CINEMA_LISTA)
      .eq('type', 'movie')
      .gte('created_at', limite)
      .order('created_at', { ascending: false })
      .limit(12),
    // séries cadastradas na última semana
    supabasePublic.from('series').select(COLS_SERIE_LISTA).gte('created_at', limite).order('created_at', { ascending: false }).limit(12),
    // episódios novos (uma série antiga que ganhou episódio também é "chegada nova")
    supabasePublic.from('episodios').select('temporada_id,created_at').gte('created_at', limite).order('created_at', { ascending: false }).limit(200),
    // últimas séries pelo número do cadastro (cobre séries salvas SEM data de criação)
    supabasePublic.from('series').select(COLS_SERIE_LISTA).order('id_n', { ascending: false }).limit(15)
  ]);

  const itens = ((rf.data || []) as Linha[])
    .filter((f) => !explicitamenteAdulto(f.category) && !explicitamenteAdulto(f.genre))
    .map((f) => ({ quando: String(f.created_at), item: filmeParaItem(f) }));

  // série -> data mais recente (cadastro da série ou do último episódio)
  const quandoSerie = new Map<number, string>();
  const marcar = (id: number, quando: string) => {
    const atual = quandoSerie.get(id);
    if (!atual || quando > atual) quandoSerie.set(id, quando);
  };
  const linhasSerie = new Map<number, Linha>();
  for (const sr of (rs.error ? [] : (rs.data || [])) as Linha[]) {
    linhasSerie.set(sr.id_n, sr);
    marcar(sr.id_n, String(sr.created_at));
  }
  {
    const ult = (rUlt.error ? [] : (rUlt.data || [])) as Linha[];
    const corte = ult.find((x) => x.created_at && String(x.created_at) < limite);
    const idCorte = corte ? Number(corte.id_n) : -1;
    for (const sr of ult) {
      if (!sr.created_at && Number(sr.id_n) > idCorte && !linhasSerie.has(sr.id_n)) {
        linhasSerie.set(sr.id_n, sr);
        marcar(sr.id_n, new Date().toISOString());
      }
    }
  }
  const eps = (re.error ? [] : (re.data || [])) as Linha[];
  const tempIds = Array.from(new Set(eps.map((e) => e.temporada_id).filter(Boolean)));
  if (tempIds.length) {
    const { data: temps } = await supabasePublic.from('temporadas').select('id_n,serie_id').in('id_n', tempIds.slice(0, 100));
    const serieDaTemp = new Map<number, number>((temps || []).map((t: any) => [t.id_n, t.serie_id]));
    for (const e of eps) {
      const sid = serieDaTemp.get(e.temporada_id);
      if (sid) marcar(sid, String(e.created_at));
    }
    const faltam = Array.from(quandoSerie.keys()).filter((id) => !linhasSerie.has(id)).slice(0, 20);
    if (faltam.length) {
      const { data: extra } = await supabasePublic.from('series').select(COLS_SERIE_LISTA).in('id_n', faltam);
      (extra || []).forEach((sr: any) => linhasSerie.set(sr.id_n, sr));
    }
  }
  for (const [id, quando] of quandoSerie) {
    const s = linhasSerie.get(id);
    if (!s || explicitamenteAdulto(s.genero)) continue;
    itens.push({
      quando,
      item: {
        id: s.id_n,
        href: `/series/${s.id_n}`,
        titulo: limparTituloExibicao(s.titulo || ''),
        poster: tamanhoTMDB(s.poster || s.capa, 'w500'),
        fundo: tamanhoTMDB(s.banner, 'w1280'),
        ano: s.ano ?? null,
        rating: s.rating ?? null,
        trailer: s.trailer ?? null,
        duracao: s.tmdb_runtime ?? null,
        descricao: s.descricao ?? null,
        tmdbId: s.tmdb_id ?? null,
        tipo: 'series' as unknown as 'movie',
        categoria: s.genero ?? null
      }
    });
  }
  // Filmes e séries têm cotas separadas: muitos filmes novos não podem empurrar as séries para fora.
  const ordenar = (l: typeof itens) => l.sort((a, b) => b.quando.localeCompare(a.quando));
  const soSeries = ordenar(itens.filter((x) => x.item.tipo === ('series' as unknown as 'movie')));
  const soFilmes = ordenar(itens.filter((x) => x.item.tipo !== ('series' as unknown as 'movie')));
  const TOTAL = 18;
  const cotaSeries = Math.min(soSeries.length, Math.max(TOTAL - soFilmes.length, 8));
  const escolhidos = [...soSeries.slice(0, cotaSeries), ...soFilmes.slice(0, TOTAL - cotaSeries)];
  return ordenar(escolhidos).map((x) => x.item);
}

export const getRecemChegados = unstable_cache(montarRecemChegados, ['recem-chegados-v3'], { revalidate: 600 });

export interface Programacao {
  chave: string;
  exibir_de: string | null;
  exibir_ate: string | null;
  destaque: string | null;
}

/** Programação de seções (tabela nova `secoes_programadas`; veja supabase/secoes_programadas.sql). */
async function lerProgramacoes(): Promise<Programacao[]> {
  const { data, error } = await supabasePublic
    .from('secoes_programadas')
    .select('chave,exibir_de,exibir_ate,destaque')
    .eq('ativo', true);
  return error ? [] : ((data || []) as Programacao[]);
}
export const getProgramacoes = unstable_cache(lerProgramacoes, ['secoes-programadas'], { revalidate: 120 });


/**
 * "Porque você assistiu X": títulos do mesmo gênero do último filme assistido
 * (ou muito bem avaliado) pelo perfil ativo. Por usuário, então não usa cache.
 */
export async function getPorqueAssistiu(perfilId: string): Promise<{ titulo: string; itens: any[] } | null> {
  const { data: sessao } = await supabaseServer.auth.getSession();
  const userId = sessao.session?.user?.id;
  if (!userId) return null;

  let baseId: number | null = null;
  const { data: prog } = await supabaseServer
    .from('user_progress')
    .select('content_id')
    .eq('user_id', userId)
    .eq('perfil_id', perfilId)
    .order('last_watched', { ascending: false })
    .limit(8);
  let baseEpisodio: number | null = null;
  for (const p of prog || []) {
    const n = Number(p.content_id);
    if (n > 0) {
      baseId = n;
      break;
    }
    if (n < 0) {
      baseEpisodio = -n; // o último assistido foi um episódio de série
      break;
    }
  }
  if (baseEpisodio) {
    const { data: ep } = await supabasePublic.from('episodios').select('temporadas(serie_id)').eq('id_n', baseEpisodio).maybeSingle();
    const serieId = (ep as any)?.temporadas?.serie_id;
    if (serieId) {
      const { data: base } = await supabasePublic.from('series').select('id_n,titulo,genero').eq('id_n', serieId).maybeSingle();
      const genero = String(base?.genero || '').split(/[,/]/)[0].trim();
      if (base && genero) {
        const { data } = await supabasePublic
          .from('series')
          .select(COLS_SERIE_LISTA)
          .ilike('genero', `%${genero}%`)
          .neq('id_n', serieId)
          .order('rating', { ascending: false, nullsFirst: false })
          .limit(30);
        const itens = unicosPorFranquia(
          ((data || []) as Linha[]).filter((x) => !explicitamenteAdulto(x.genero)).sort(() => Math.random() - 0.5),
          new Set<string>(),
          12
        ).map((x: Linha) => ({
          id: x.id_n,
          href: `/series/${x.id_n}`,
          titulo: limparTituloExibicao(x.titulo || ''),
          poster: tamanhoTMDB(x.poster || x.capa, 'w500'),
          fundo: tamanhoTMDB(x.banner, 'w1280'),
          ano: x.ano ?? null,
          rating: x.rating ?? null,
          trailer: x.trailer ?? null,
          duracao: x.tmdb_runtime ?? null,
          descricao: x.descricao ?? null,
          tmdbId: x.tmdb_id ?? null,
          tipo: 'series' as const,
          categoria: x.genero ?? null
        }));
        if (itens.length) return { titulo: `Porque você assistiu ${limparTituloExibicao(base.titulo || '')}`, itens };
      }
    }
  }
  if (!baseId) {
    const { data: av } = await supabaseServer
      .from('ratings')
      .select('content_id')
      .eq('user_id', userId)
      .gte('rating', 4)
      .like('content_id', 'movie-%')
      .order('updated_at', { ascending: false })
      .limit(1);
    const m = av?.[0]?.content_id?.match(/movie-(\d+)/);
    if (m) baseId = Number(m[1]);
  }
  if (!baseId) return null;

  const { data: base } = await supabasePublic.from('cinema').select('id,titulo,category').eq('id', baseId).maybeSingle();
  if (!base) return null;
  const genero = String(base.category || '').split(/[,/]/)[0].trim();
  if (!genero) return null;

  const { data } = await supabasePublic
    .from('cinema')
    .select(COLS_CINEMA_LISTA)
    .eq('type', 'movie')
    .ilike('category', `%${genero}%`)
    .neq('id', baseId)
    .order('rating', { ascending: false, nullsFirst: false })
    .limit(30);
  const itens = unicosPorFranquia(
    (data || [])
      .filter((f: Linha) => !explicitamenteAdulto(f.category) && !explicitamenteAdulto(f.genre))
      .sort(() => Math.random() - 0.5) as Linha[],
    new Set<string>([chaveFranquia(base.titulo || '')]),
    12
  ).map((f: Linha) => filmeParaItem(f));
  if (itens.length === 0) return null;
  return { titulo: `Porque você assistiu ${limparTituloExibicao(base.titulo || '')}`, itens };
}

/**
 * Estreias do cinema que VOCÊ já tem: cruza "em cartaz" e "em breve" do TMDB (Brasil)
 * com o seu banco pelo tmdb_id. Só aparece título que existe no catálogo; sem nenhum, a seção some.
 */
const montarEstreias = unstable_cache(
  async () => {
    const [a, b] = await Promise.all([
      tmdbFetch('/movie/now_playing?language=pt-BR&region=BR&page=1'),
      tmdbFetch('/movie/upcoming?language=pt-BR&region=BR&page=1')
    ]);
    const ids = Array.from(new Set([...(a?.results || []), ...(b?.results || [])].map((r: any) => r.id))).slice(0, 80);
    if (ids.length === 0) return [];
    const { data } = await supabasePublic.from('cinema').select(COLS_CINEMA_LISTA).eq('type', 'movie').in('tmdb_id', ids).limit(16);
    return ((data || []) as Linha[])
      .filter((f) => !explicitamenteAdulto(f.category) && !explicitamenteAdulto(f.genre))
      .map((f) => filmeParaItem(f));
  },
  ['home-estreias-v1'],
  { revalidate: 43200 }
);
export function getEstreiasNoCatalogo() {
  return montarEstreias();
}

/**
 * "Seus gêneros favoritos": o gênero que mais aparece nos últimos filmes assistidos do perfil,
 * com títulos bem avaliados DO SEU CATÁLOGO que o perfil ainda não assistiu. Sem custo de IA.
 */
export async function getGenerosFavoritos(perfilId: string): Promise<{ titulo: string; itens: any[] } | null> {
  const { data: sessao } = await supabaseServer.auth.getSession();
  const userId = sessao.session?.user?.id;
  if (!userId) return null;
  const { data: prog } = await supabaseServer
    .from('user_progress')
    .select('content_id')
    .eq('user_id', userId)
    .eq('perfil_id', perfilId)
    .order('last_watched', { ascending: false })
    .limit(40);
  const vistos = (prog || []).map((p) => Number(p.content_id)).filter((n) => n > 0);
  if (vistos.length < 3) return null;
  const { data: filmes } = await supabasePublic.from('cinema').select('id,category').in('id', vistos);
  const conta = new Map<string, number>();
  (filmes || []).forEach((f: Linha) =>
    String(f.category || '')
      .split(/[,/]/)
      .map((g) => g.trim())
      .filter((g) => g && !contemTermoAdulto(g))
      .forEach((g) => conta.set(g, (conta.get(g) || 0) + 1))
  );
  const top = Array.from(conta.entries()).sort((a, b) => b[1] - a[1])[0];
  if (!top || top[1] < 2) return null;
  const { data } = await supabasePublic
    .from('cinema')
    .select(COLS_CINEMA_LISTA)
    .eq('type', 'movie')
    .ilike('category', `%${top[0]}%`)
    .not('id', 'in', `(${vistos.join(',')})`)
    .order('rating', { ascending: false, nullsFirst: false })
    .limit(30);
  const itens = (data || [])
    .filter((f: Linha) => !explicitamenteAdulto(f.category) && !explicitamenteAdulto(f.genre))
    .sort(() => Math.random() - 0.5)
    .slice(0, 12)
    .map((f: Linha) => filmeParaItem(f));
  return itens.length >= 4 ? { titulo: `Seus gêneros favoritos: ${top[0]}`, itens } : null;
}

function minutosDe(d: unknown): number | null {
  const t = String(d ?? '').toLowerCase();
  const h = t.match(/(\d+)\s*h/);
  const m = t.match(/(\d+)\s*m/);
  if (h || m) return (h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0);
  const n = t.match(/^\s*(\d{2,3})\s*$/);
  return n ? Number(n[1]) : null;
}

async function montarSelecaoDoDia(tipo: 'curtos' | 'familia', dia: string) {
  const { data } = await supabasePublic
    .from('cinema')
    .select(COLS_CINEMA_LISTA)
    .eq('type', 'movie')
    .not('poster', 'is', null)
    .gte('rating', 6.5)
    .order('rating', { ascending: false })
    .limit(400);
  let pool = ((data || []) as Linha[]).filter((f) => !explicitamenteAdulto(f.category) && !explicitamenteAdulto(f.genre) && !contemTermoAdulto(f.category) && !contemTermoAdulto(f.genre));
  if (tipo === 'curtos') pool = pool.filter((f) => { const m = minutosDe(f.duration); return m !== null && m >= 60 && m <= 95; });
  else pool = pool.filter((f) => /fam[ií]lia|anima[cç][aã]o|aventura infantil/i.test(`${f.category || ''} ${f.genre || ''}`));
  const rand = semente(`${tipo}-${dia}`);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return unicosPorFranquia(pool.map((f) => ({ ...f, titulo: f.titulo })) as any, new Set<string>(), 8).map((f: any) => filmeParaItem(f));
}

export function getSelecaoDoDia(tipo: 'curtos' | 'familia') {
  const dia = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  return unstable_cache(() => montarSelecaoDoDia(tipo, dia), ['selecao-dia', tipo, dia], { revalidate: 60 * 60 * 6 })();
}

/** "Terminar a saga": filmes da mesma franquia de algo que o perfil já assistiu até o fim, e que ele ainda não viu. */
export async function getTerminarSaga(perfilId: string): Promise<{ titulo: string; itens: any[] } | null> {
  const { data: u } = await supabaseServer.auth.getUser();
  const userId = u.user?.id;
  if (!userId) return null;
  const { data: prog } = await supabaseServer
    .from('user_progress')
    .select('content_id,watched_time,duration,last_watched')
    .eq('user_id', userId)
    .eq('perfil_id', perfilId)
    .gt('content_id', 0)
    .order('last_watched', { ascending: false })
    .limit(60);
  const vistosIds = new Set((prog || []).map((p: any) => Number(p.content_id)));
  const terminados = (prog || []).filter((p: any) => Number(p.duration) > 0 && Number(p.watched_time) / Number(p.duration) >= 0.9).slice(0, 12);
  if (terminados.length === 0) return null;
  const { data: base } = await supabasePublic.from('cinema').select('id,titulo').in('id', terminados.map((p: any) => Number(p.content_id)));
  for (const b of (base || []) as Linha[]) {
    const chave = chaveFranquia(b.titulo || '');
    const primeira = chave.split(' ')[0];
    if (!primeira || primeira.length < 3) continue;
    const { data: cand } = await supabasePublic
      .from('cinema')
      .select(COLS_CINEMA_LISTA)
      .eq('type', 'movie')
      .ilike('titulo', `%${primeira.replace(/[%,()]/g, ' ')}%`)
      .order('year', { ascending: true })
      .limit(30);
    const faltam = ((cand || []) as Linha[]).filter((c) => chaveFranquia(c.titulo || '') === chave && !vistosIds.has(c.id) && !explicitamenteAdulto(c.category));
    if (faltam.length >= 1) {
      const nome = (b.titulo || '').split(/[:\u2013\u2014]| - /)[0].replace(/\s+\d+$/, '').trim();
      return { titulo: `Terminar a saga: ${nome}`, itens: faltam.slice(0, 8).map((f) => filmeParaItem(f)) };
    }
  }
  return null;
}


const CLIMAS: Record<string, { titulo: string; generos: string[] }> = {
  chorar: { titulo: 'Para chorar', generos: ['Drama', 'Romance'] },
  rir: { titulo: 'Para rir sem pensar', generos: ['Comédia'] },
  suspense: { titulo: 'Noite de arrepios', generos: ['Terror', 'Crime'] }
};

/** Coleção por clima (chorar, rir, suspense): sorteia entre os mais bem avaliados de cada gênero, sem conteúdo adulto. */
export async function getPorClima(chave: string): Promise<{ titulo: string; itens: any[] } | null> {
  const c = CLIMAS[chave];
  if (!c) return null;
  const filtro = c.generos.map((g) => `category.ilike.%${g}%`).join(',');
  const { data } = await supabasePublic
    .from('cinema')
    .select(COLS_CINEMA_LISTA)
    .eq('type', 'movie')
    .or(filtro)
    .order('rating', { ascending: false, nullsFirst: false })
    .limit(40);
  const dia = Math.floor(Date.now() / 86_400_000);
  const itens = (data || [])
    .filter((f: Linha) => !explicitamenteAdulto(f.category) && !explicitamenteAdulto(f.genre) && !contemTermoAdulto(f.category))
    .map((f: Linha, i: number) => ({ f, k: (i * 7919 + dia * 31 + chave.length) % 997 }))
    .sort((a, b) => a.k - b.k)
    .slice(0, 12)
    .map((x) => filmeParaItem(x.f));
  return itens.length >= 5 ? { titulo: c.titulo, itens } : null;
}
