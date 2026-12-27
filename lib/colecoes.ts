import { COLS_CINEMA_LISTA, COLS_SERIE_LISTA } from './colunas';
import { unstable_cache } from 'next/cache';
import { createClient } from '@supabase/supabase-js';
import { tmdbFetch as tmdbFetchBase, ultimoErroTmdb } from './tmdb';
import { LIVROS_FIXOS } from './livrosCatalogo';

// Coleções (livros, prisão, prêmios…) fazem MUITAS chamadas ao TMDB: precisam de mais tempo que uma página comum.
// (Com 4 s, chamadas lentas voltavam vazias e a seção inteira sumia da Home — e ficava assim por 12 h no cache.)
const tmdbFetch = (path: string) => tmdbFetchBase(path, 15000);
import { supabasePublic } from './supabase/server';
import { contemTermoAdulto } from './kidsMode';
import { limparTituloExibicao, tamanhoTMDB } from './exibicao';
import premiados from '../data/premiados.json';

export interface ItemColecao {
  id: number;
  href: string;
  titulo: string;
  poster: string | null;
  fundo: string | null;
  ano: number | null;
  rating: number | null;
  trailer: string | null;
  duracao: string | null;
  descricao: string | null;
  tmdbId: number | null;
  tipo: 'movie' | 'series';
  categoria: string | null;
}

type Alvo = { id: number; tipo: 'movie' | 'series' };

/** Resolve nomes de palavras-chave do TMDB (ex.: "prison") para ids, exigindo nome idêntico. */
async function idsDePalavrasChave(nomes: (string | number)[]): Promise<number[]> {
  const achados = await Promise.all(
    nomes.map(async (nome) => {
      if (typeof nome === 'number') return nome; // id fixo do TMDB: não depende do nome (o TMDB renomeia palavras-chave)
      const d = await tmdbFetch(`/search/keyword?query=${encodeURIComponent(nome)}`);
      const lista = (d?.results || []) as { id: number; name: string }[];
      const alvo = nome.toLowerCase();
      const exato = lista.find((k) => k.name.toLowerCase() === alvo) || lista.find((k) => k.name.toLowerCase().startsWith(alvo));
      return exato?.id as number | undefined;
    })
  );
  return achados.filter((x): x is number => !!x);
}

async function descobrir(
  tipo: 'movie' | 'tv',
  filtros: string,
  paginas = [1, 2, 3]
): Promise<{ id: number }[]> {
  const listas = await Promise.all(
    paginas.map((p) => tmdbFetch(`/discover/${tipo}?language=pt-BR&include_adult=false&page=${p}&${filtros}`))
  );
  return listas.flatMap((l) => (l?.results || []) as { id: number }[]);
}

/** Cruza os ids do TMDB com o SEU banco (por tmdb_id) e devolve só o que você tem. */
async function cruzarComBanco(alvos: Alvo[], limite = 20): Promise<ItemColecao[]> {
  const filmes = Array.from(new Set(alvos.filter((a) => a.tipo === 'movie').map((a) => a.id))).slice(0, 150);
  const series = Array.from(new Set(alvos.filter((a) => a.tipo === 'series').map((a) => a.id))).slice(0, 150);
  const [rf, rs] = await Promise.all([
    filmes.length
      ? supabasePublic.from('cinema').select(COLS_CINEMA_LISTA).eq('type', 'movie').in('tmdb_id', filmes)
      : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    series.length
      ? supabasePublic.from('series').select(COLS_SERIE_LISTA).in('tmdb_id', series)
      : Promise.resolve({ data: [] as Record<string, unknown>[] })
  ]);

  const porId = new Map<string, ItemColecao>();
  for (const f of (rf.data || []) as Record<string, any>[]) {
    if (contemTermoAdulto(f.category) || contemTermoAdulto(f.genre)) continue;
    porId.set(`m${f.tmdb_id}`, {
      id: f.id,
      href: `/filmes/${f.id}`,
      titulo: limparTituloExibicao(f.titulo || ''),
      poster: tamanhoTMDB(f.poster || f.banner, 'w500'),
      fundo: tamanhoTMDB(f.backdrop || f.banner, 'w1280'),
      ano: f.year ?? null,
      rating: f.rating ?? null,
      trailer: f.trailer ?? null,
      duracao: f.duration ?? null,
      descricao: f.description ?? null,
      tmdbId: f.tmdb_id ?? null,
      tipo: 'movie',
      categoria: f.category || f.genre || null
    });
  }
  for (const s of (rs.data || []) as Record<string, any>[]) {
    if (contemTermoAdulto(s.genero)) continue;
    porId.set(`s${s.tmdb_id}`, {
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
      tipo: 'series',
      categoria: s.genero ?? null
    });
  }

  // Mantém a ORDEM do TMDB (relevância/popularidade).
  const saida: ItemColecao[] = [];
  for (const a of alvos) {
    const item = porId.get(`${a.tipo === 'movie' ? 'm' : 's'}${a.id}`);
    if (item && !saida.includes(item)) saida.push(item);
    if (saida.length >= limite) break;
  }
  return saida;
}

const alvosDe = (lista: { id: number }[], tipo: 'movie' | 'series'): Alvo[] => lista.map((x) => ({ id: x.id, tipo }));

/** Intercala filmes e séries para a seção ficar variada. */
function intercalar(a: Alvo[], b: Alvo[]): Alvo[] {
  const r: Alvo[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i]) r.push(a[i]);
    if (b[i]) r.push(b[i]);
  }
  return r;
}

async function porPalavrasChave(nomes: (string | number)[], extra = 'vote_count.gte=150&sort_by=popularity.desc'): Promise<Alvo[]> {
  const ids = await idsDePalavrasChave(nomes);
  if (ids.length === 0) return [];
  const kw = `with_keywords=${ids.join('|')}`;
  const [f, s] = await Promise.all([descobrir('movie', `${kw}&${extra}`), descobrir('tv', `${kw}&${extra}`)]);
  return intercalar(alvosDe(f, 'movie'), alvosDe(s, 'series'));
}

// ---------------------------------------------------------------- coleções

async function principaisBuscas(): Promise<Alvo[]> {
  // O TMDB não informa "o que mais se pesquisa"; usamos o que está em
  // alta na semana (a melhor aproximação pública disponível).
  const [f, s] = await Promise.all([
    tmdbFetch('/trending/movie/week?language=pt-BR'),
    tmdbFetch('/trending/tv/week?language=pt-BR')
  ]);
  const p2 = await Promise.all([
    tmdbFetch('/trending/movie/week?language=pt-BR&page=2'),
    tmdbFetch('/trending/tv/week?language=pt-BR&page=2')
  ]);
  const fl = [...(f?.results || []), ...(p2[0]?.results || [])];
  const sl = [...(s?.results || []), ...(p2[1]?.results || [])];
  return intercalar(alvosDe(fl, 'movie'), alvosDe(sl, 'series'));
}

// 818 = "based on novel or book" no TMDB (id fixo) + o nome como reforço.
const baseadosEmLivros = () => porPalavrasChave([818, 'based on novel']);
const contraOSistema = () =>
  porPalavrasChave(['corruption', 'conspiracy', 'whistleblower', 'rebellion', 'political corruption']);
const topPrisao = () =>
  porPalavrasChave(['prison', 'prison escape', 'prisoner', 'jail', 'wrongful imprisonment']);
// "Mexem com a gente": dramas emocionantes (lágrimas, superação, amor e perda).
const mexemComAGente = () =>
  porPalavrasChave(['tearjerker', 'heartbreaking', 'grief', 'loss of loved one', 'emotional'], 'vote_count.gte=300&vote_average.gte=7&sort_by=vote_average.desc');

async function emmyEOscar(): Promise<Alvo[]> {
  const todos = [
    ...(premiados.oscar_melhor_filme_indicados as { t: string; a: number; tipo: string }[]),
    ...(premiados.emmy_melhor_serie_vencedoras as { t: string; a: number; tipo: string }[])
  ];
  const alvos = (
    await Promise.all(
      todos.map(async (e): Promise<Alvo | null> => {
        const tipo = e.tipo === 'tv' ? 'tv' : 'movie';
        const ano = tipo === 'tv' ? `first_air_date_year=${e.a}` : `year=${e.a}`;
        const d = await tmdbFetch(`/search/${tipo}?query=${encodeURIComponent(e.t)}&${ano}&language=pt-BR`);
        const r = d?.results?.[0];
        return r ? { id: r.id, tipo: tipo === 'tv' ? 'series' : 'movie' } : null;
      })
    )
  ).filter((x): x is Alvo => !!x);
  return alvos;
}

/** Reserva SEM TMDB: acha títulos do SEU catálogo pelas palavras da sinopse (usa o tmdb_id deles para montar a seção). */
async function alvosPorTexto(termos: string[]): Promise<Alvo[]> {
  const orF = termos.map((t) => `description.ilike.%${t}%`).join(',');
  const orS = termos.map((t) => `descricao.ilike.%${t}%`).join(',');
  const [rf, rs] = await Promise.all([
    supabasePublic.from('cinema').select('tmdb_id,rating').eq('type', 'movie').not('tmdb_id', 'is', null).or(orF).order('rating', { ascending: false, nullsFirst: false }).limit(40),
    supabasePublic.from('series').select('tmdb_id,rating').not('tmdb_id', 'is', null).or(orS).order('rating', { ascending: false, nullsFirst: false }).limit(40)
  ]);
  return intercalar(
    ((rf.data || []) as { tmdb_id: number }[]).map((x) => ({ id: x.tmdb_id, tipo: 'movie' as const })),
    ((rs.data || []) as { tmdb_id: number }[]).map((x) => ({ id: x.tmdb_id, tipo: 'series' as const }))
  );
}

export const COLECOES: { id: string; titulo: string; fn: () => Promise<Alvo[]>; limite?: number; texto?: string[]; fixos?: Alvo[] }[] = [
  { id: 'principais-buscas', titulo: 'Principais buscas', fn: principaisBuscas },
  { id: 'baseados-livros', titulo: 'Baseados em livros', fn: baseadosEmLivros, fixos: LIVROS_FIXOS, texto: ['baseado no livro', 'baseado em livro', 'baseada no livro', 'baseado no romance', 'baseado em romance', 'baseada no romance', 'baseado na obra', 'adaptação do livro', 'adaptação do romance', 'best-seller', 'bestseller', 'livro de'] },
  { id: 'contra-o-sistema', titulo: 'Contra o sistema', fn: contraOSistema, texto: ['corrupção', 'corrupto', 'conspiração', 'denunciante', 'sistema corrupto', 'rebelião'] },
  { id: 'mexem-com-a-gente', titulo: 'Mexem com a gente', fn: mexemComAGente },
  { id: 'top-prisao', titulo: 'Top sobre prisão', fn: topPrisao, texto: ['prisão', 'preso', 'presídio', 'penitenciária', 'cadeia', 'fuga da prisão', 'encarcerado'] },
  { id: 'emmy-oscar', titulo: 'Emmy e Oscar', fn: emmyEOscar, limite: 30 }
];

/**
 * Todas as coleções, em cache de 12h (Oscar/Emmy: 7 dias no TMDB via
 * revalidate do fetch). Cada coleção custa ~6 chamadas ao TMDB e 2 ao
 * Supabase UMA vez a cada 12h — dentro do plano gratuito.
 */
// Reserva: a última lista boa (ids do TMDB) fica salva no Supabase (tabela colecoes_salvas). Se o TMDB falhar
// ou vier vazio, a seção continua aparecendo — cruzada com o banco ATUAL — e o motivo da falha fica em `diag`.
function adminSb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && chave ? createClient(url, chave, { auth: { persistSession: false } }) : null;
}

async function resolverColecao(c: (typeof COLECOES)[number]): Promise<ItemColecao[]> {
  const admin = adminSb();
  let alvos: Alvo[] = [];
  let diag = '';
  try { alvos = await c.fn(); diag = `tmdb:${alvos.length}`; } catch (e) { diag = 'erro:' + String((e as Error)?.message || e).slice(0, 120); }
  if (!alvos.length) diag += ` (${ultimoErroTmdb || 'vazio'})`;
  let itens = alvos.length ? await cruzarComBanco(alvos, c.limite ?? 20) : [];
  diag += ` banco:${itens.length}`;
  if (itens.length < 3 && (c.texto || c.fixos)) {
    try {
      const extra = [...(c.fixos || []), ...(c.texto ? await alvosPorTexto(c.texto) : [])];
      itens = await cruzarComBanco(extra, c.limite ?? 20);
      diag += ` catalogo:${itens.length}`;
    } catch { /* ok */ }
  }
  if (alvos.length && itens.length >= 3 && admin) {
    try { await admin.from('colecoes_salvas').upsert({ id: c.id, alvos, diag, atualizado_em: new Date().toISOString() }); } catch { /* ok */ }
  }
  if (itens.length < 3 && admin) {
    try {
      const { data } = await admin.from('colecoes_salvas').select('alvos').eq('id', c.id).maybeSingle();
      const salvos = (data?.alvos || []) as Alvo[];
      if (salvos.length) itens = await cruzarComBanco(salvos, c.limite ?? 20);
      diag += ` reserva:${itens.length}`;
    } catch { /* ok */ }
    try { await admin.from('colecoes_salvas').upsert({ id: c.id + ':diag', alvos: [], diag, atualizado_em: new Date().toISOString() }); } catch { /* ok */ }
  }
  if (itens.length < 3) throw new Error('coleção vazia: não guardar no cache');
  return itens;
}

// Cada coleção tem o PRÓPRIO cache: se uma vier vazia/com falha, o erro impede de gravar no cache
// (o unstable_cache não guarda quando a função falha) e ela é tentada de novo na próxima abertura.
const colecoesEmCache = COLECOES.map((c) => ({
  id: c.id,
  titulo: c.titulo,
  ler: unstable_cache(() => resolverColecao(c), ['colecao-v3', c.id], { revalidate: 43200 })
}));

export async function getColecoes() {
  const resultados = await Promise.all(
    colecoesEmCache.map(async (c) => ({ id: c.id, titulo: c.titulo, itens: await c.ler().catch(() => [] as ItemColecao[]) }))
  );
  return resultados.filter((r) => r.itens.length >= 3);
}
