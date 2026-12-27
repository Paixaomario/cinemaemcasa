import { COLS_CINEMA_LISTA, COLS_SERIE_LISTA } from './colunas';
import { unstable_cache } from 'next/cache';
import { tmdbFetch } from './tmdb';
import { supabasePublic } from './supabase/server';
import { contemTermoAdulto } from './kidsMode';
import { limparTituloExibicao, tamanhoTMDB } from './exibicao';

export interface ItemTop10 {
  posicao: number;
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
  /** Quantas pessoas da casa assistiram (só no Top 10 da casa). */
  vistoPor?: number;
}

// Serviços de streaming (IDs de "onde assistir" do TMDB, região Brasil).
const PROVEDORES_BR = [
  8, //   Netflix
  119, // Amazon Prime Video
  337, // Disney+
  1899, // Max (HBO Max)
  350, // Apple TV+
  307, // Globoplay
  531 //  Paramount+
];

type Lista = { id: number }[];

async function listaPopular(tipo: 'movie' | 'tv', provedor: number, pagina: number): Promise<Lista> {
  const dados = await tmdbFetch(
    `/discover/${tipo}?language=pt-BR&watch_region=BR&with_watch_providers=${provedor}` +
      `&with_watch_monetization_types=flatrate&sort_by=popularity.desc&page=${pagina}`
  );
  return dados?.results || [];
}

async function listaTendencia(tipo: 'movie' | 'tv', pagina: number): Promise<Lista> {
  const dados = await tmdbFetch(`/trending/${tipo}/day?language=pt-BR&page=${pagina}`);
  return dados?.results || [];
}

/**
 * Pontua cada título pelo quanto ele aparece no topo dos grandes
 * streamings (7 serviços, Brasil) e nas tendências do dia. Quanto mais
 * alto e em mais serviços, maior a pontuação.
 */
async function pontuarTMDB(): Promise<{ filmes: Map<number, number>; series: Map<number, number> }> {
  const filmes = new Map<number, number>();
  const series = new Map<number, number>();
  const somar = (mapa: Map<number, number>, lista: Lista, peso: number) =>
    lista.forEach((item, i) => mapa.set(item.id, (mapa.get(item.id) || 0) + (40 - i) * peso));

  const tarefas: Promise<void>[] = [];
  for (const p of PROVEDORES_BR) {
    for (const pagina of [1, 2]) {
      tarefas.push(listaPopular('movie', p, pagina).then((l) => somar(filmes, l, 1)));
      tarefas.push(listaPopular('tv', p, pagina).then((l) => somar(series, l, 1)));
    }
  }
  for (const pagina of [1, 2, 3]) {
    tarefas.push(listaTendencia('movie', pagina).then((l) => somar(filmes, l, 1.5)));
    tarefas.push(listaTendencia('tv', pagina).then((l) => somar(series, l, 1.5)));
  }
  await Promise.all(tarefas);
  return { filmes, series };
}

interface Candidato extends Omit<ItemTop10, 'posicao'> {
  pontos: number;
}

// Só os 150 de maior pontuação vão para a consulta (poupa o Supabase).
function maisPontuados(m: Map<number, number>): number[] {
  return Array.from(m.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 150)
    .map(([id]) => id);
}

const PALAVRAS_VAZIAS = new Set(['o', 'a', 'os', 'as', 'um', 'uma', 'e', 'de', 'da', 'do', 'the', 'of', 'and']);

/**
 * Chave de "franquia": Harry Potter e a Pedra Filosofal / Harry Potter e
 * a Câmara Secreta → "harry potter". Serve para a lista não ter 5
 * filmes da mesma saga.
 */
export function chaveFranquia(titulo: string): string {
  const base = titulo
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\(.*?\)/g, ' ')
    .split(/[:\u2013\u2014]| - /)[0]
    .replace(/\b(\d+|i{1,3}|iv|v|vi{0,3}|ix|x)\b/g, ' ')
    .replace(/[^a-z0-9\s-]/g, ' ');
  const palavras = base.split(/\s+/).filter((p) => p && !PALAVRAS_VAZIAS.has(p));
  return palavras.slice(0, 2).join(' ') || titulo.toLowerCase();
}

/** Mantém só o título mais bem pontuado de cada franquia (lista já ordenada). */
function diversificar<T extends { titulo: string }>(lista: T[]): T[] {
  const vistas = new Set<string>();
  return lista.filter((item) => {
    const k = chaveFranquia(item.titulo);
    if (vistas.has(k)) return false;
    vistas.add(k);
    return true;
  });
}

async function montarTop10(apenas?: 'series' | 'filmes'): Promise<ItemTop10[]> {
  const { filmes: todosFilmes, series: todasSeries } = await pontuarTMDB();
  const filmes = apenas === 'series' ? new Map<number, number>() : todosFilmes;
  const series = apenas === 'filmes' ? new Map<number, number>() : todasSeries;
  const candidatos: Candidato[] = [];

  const idsFilmes = maisPontuados(filmes);
  const idsSeries = maisPontuados(series);

  // Quais desses títulos existem no SEU banco (casamento por tmdb_id).
  const [resFilmes, resSeries] = await Promise.all([
    idsFilmes.length
      ? supabasePublic.from('cinema').select(COLS_CINEMA_LISTA).eq('type', 'movie').in('tmdb_id', idsFilmes)
      : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    idsSeries.length
      ? supabasePublic.from('series').select(COLS_SERIE_LISTA).in('tmdb_id', idsSeries)
      : Promise.resolve({ data: [] as Record<string, unknown>[] })
  ]);

  for (const f of (resFilmes.data || []) as Record<string, any>[]) {
    if (contemTermoAdulto(f.category) || contemTermoAdulto(f.genre)) continue;
    candidatos.push({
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
      categoria: f.category || f.genre || null,
      pontos: filmes.get(f.tmdb_id) || 0
    });
  }
  for (const s of (resSeries.data || []) as Record<string, any>[]) {
    if (contemTermoAdulto(s.genero)) continue;
    candidatos.push({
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
      categoria: s.genero ?? null,
      pontos: series.get(s.tmdb_id) || 0
    });
  }

  candidatos.sort((a, b) => b.pontos - a.pontos);
  // Reserva de 40 candidatos já diversificados (a Home escolhe 10 sem repetir entre as listas).
  let escolhidos = diversificar(candidatos).slice(0, 40);

  // Se o seu banco tem menos de 10 dos títulos em alta, completa com os
  // filmes mais bem avaliados do catálogo, para a seção ficar sempre com 10.
  if (escolhidos.length < 10 && apenas === 'series') {
    const jaTem = new Set(escolhidos.map((c) => c.id));
    const { data } = await supabasePublic
      .from('series')
      .select(COLS_SERIE_LISTA)
      .not('rating', 'is', null)
      .order('rating', { ascending: false })
      .limit(60);
    for (const sr of (data || []) as Record<string, any>[]) {
      if (escolhidos.length >= 10) break;
      if (jaTem.has(sr.id_n) || contemTermoAdulto(sr.genero)) continue;
      escolhidos.push({
        id: sr.id_n,
        href: `/series/${sr.id_n}`,
        titulo: limparTituloExibicao(sr.titulo || ''),
        poster: tamanhoTMDB(sr.poster || sr.capa, 'w500'),
        fundo: tamanhoTMDB(sr.banner, 'w1280'),
        ano: sr.ano ?? null,
        rating: sr.rating ?? null,
        trailer: sr.trailer ?? null,
        duracao: sr.tmdb_runtime ?? null,
        descricao: sr.descricao ?? null,
        tmdbId: sr.tmdb_id ?? null,
        tipo: 'series',
        categoria: sr.genero ?? null,
        pontos: 0
      });
    }
  } else if (escolhidos.length < 10) {
    const jaTem = new Set(escolhidos.filter((c) => c.tipo === 'movie').map((c) => c.id));
    const { data } = await supabasePublic
      .from('cinema')
      .select(COLS_CINEMA_LISTA)
      .eq('type', 'movie')
      .not('rating', 'is', null)
      .order('rating', { ascending: false })
      .limit(60);
    for (const f of (data || []) as Record<string, any>[]) {
      if (escolhidos.length >= 10) break;
      if (jaTem.has(f.id) || contemTermoAdulto(f.category) || contemTermoAdulto(f.genre)) continue;
      escolhidos.push({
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
        categoria: f.category || f.genre || null,
        pontos: 0
      });
    }
  }

  escolhidos = diversificar(escolhidos).slice(0, 40);
  return escolhidos.map(({ pontos: _pontos, ...resto }, i) => ({ ...resto, posicao: i + 1 }));
}

// Top 10 em cache por 3 horas: o ranking dos streamings muda devagar e
// isso evita dezenas de chamadas ao TMDB a cada visita.
export const getTop10 = unstable_cache(() => montarTop10(), ['top10-home'], { revalidate: 10800 });
export const getTop10Filmes = unstable_cache(() => montarTop10('filmes'), ['top10-filmes-home'], { revalidate: 10800 });
export const getTop10Series = unstable_cache(() => montarTop10('series'), ['top10-series-home'], { revalidate: 10800 });
