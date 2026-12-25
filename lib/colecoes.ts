import { COLS_CINEMA_LISTA, COLS_SERIE_LISTA } from './colunas';
import { unstable_cache } from 'next/cache';
import { tmdbFetch as tmdbFetchBase } from './tmdb';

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
async function idsDePalavrasChave(nomes: string[]): Promise<number[]> {
  const achados = await Promise.all(
    nomes.map(async (nome) => {
      const d = await tmdbFetch(`/search/keyword?query=${encodeURIComponent(nome)}`);
      const exato = (d?.results || []).find((k: { name: string }) => k.name.toLowerCase() === nome.toLowerCase());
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

async function porPalavrasChave(nomes: string[], extra = 'vote_count.gte=150&sort_by=popularity.desc'): Promise<ItemColecao[]> {
  const ids = await idsDePalavrasChave(nomes);
  if (ids.length === 0) return [];
  const kw = `with_keywords=${ids.join('|')}`;
  const [f, s] = await Promise.all([descobrir('movie', `${kw}&${extra}`), descobrir('tv', `${kw}&${extra}`)]);
  return cruzarComBanco(intercalar(alvosDe(f, 'movie'), alvosDe(s, 'series')));
}

// ---------------------------------------------------------------- coleções

async function principaisBuscas() {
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
  return cruzarComBanco(intercalar(alvosDe(fl, 'movie'), alvosDe(sl, 'series')));
}

const baseadosEmLivros = () => porPalavrasChave(['based on novel or book']);
const contraOSistema = () =>
  porPalavrasChave(['corruption', 'conspiracy', 'whistleblower', 'rebellion', 'political corruption']);
const topPrisao = () =>
  porPalavrasChave(['prison', 'prison escape', 'prisoner', 'jail', 'wrongful imprisonment']);
// "Mexem com a gente": dramas emocionantes (lágrimas, superação, amor e perda).
const mexemComAGente = () =>
  porPalavrasChave(['tearjerker', 'heartbreaking', 'grief', 'loss of loved one', 'emotional'], 'vote_count.gte=300&vote_average.gte=7&sort_by=vote_average.desc');

async function emmyEOscar(): Promise<ItemColecao[]> {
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
  return cruzarComBanco(alvos, 30);
}

export const COLECOES = [
  { id: 'principais-buscas', titulo: 'Principais buscas', fn: principaisBuscas },
  { id: 'baseados-livros', titulo: 'Baseados em livros', fn: baseadosEmLivros },
  { id: 'contra-o-sistema', titulo: 'Contra o sistema', fn: contraOSistema },
  { id: 'mexem-com-a-gente', titulo: 'Mexem com a gente', fn: mexemComAGente },
  { id: 'top-prisao', titulo: 'Top sobre prisão', fn: topPrisao },
  { id: 'emmy-oscar', titulo: 'Emmy e Oscar', fn: emmyEOscar }
] as const;

/**
 * Todas as coleções, em cache de 12h (Oscar/Emmy: 7 dias no TMDB via
 * revalidate do fetch). Cada coleção custa ~6 chamadas ao TMDB e 2 ao
 * Supabase UMA vez a cada 12h — dentro do plano gratuito.
 */
// Cada coleção tem o PRÓPRIO cache: se uma vier vazia/com falha, o erro impede de gravar no cache
// (o unstable_cache não guarda quando a função falha) e ela é tentada de novo na próxima abertura.
const colecoesEmCache = COLECOES.map((c) => ({
  id: c.id,
  titulo: c.titulo,
  ler: unstable_cache(
    async () => {
      const itens = await c.fn();
      if (itens.length < 3) throw new Error('coleção vazia: não guardar no cache');
      return itens;
    },
    ['colecao-v2', c.id],
    { revalidate: 43200 }
  )
}));

export async function getColecoes() {
  const resultados = await Promise.all(
    colecoesEmCache.map(async (c) => ({ id: c.id, titulo: c.titulo, itens: await c.ler().catch(() => [] as ItemColecao[]) }))
  );
  return resultados.filter((r) => r.itens.length >= 3);
}
