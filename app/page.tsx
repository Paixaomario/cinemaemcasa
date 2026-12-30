import { COLS_CINEMA_LISTA, COLS_SERIE_LISTA } from '@/lib/colunas';
import { RetomarOutroAparelho } from '@/components/RetomarOutroAparelho';
import { Saudacao } from '@/components/Saudacao';
import { unstable_cache } from 'next/cache';
import { supabaseServer, supabasePublic } from '@/lib/supabase/server';
import { getHomeRecommendations } from '@/lib/recommendations';
import { enrichHeroes } from '@/lib/heroEnrichment';
import { amostrarCinema } from '@/lib/amostraAleatoria';
import { perfilIdServidor } from '@/lib/perfilServidor';
import { filtrarConteudoAdulto, contemTermoAdulto, COOKIE_FILTRO_ADULTO } from '@/lib/kidsMode';
import { cookies } from 'next/headers';
import { HomeSectionRow } from '@/components/HomeSectionRow';
import { HeroBanner } from '@/components/HeroBanner';
import { HorizontalRow } from '@/components/HorizontalRow';
import { Top10Row } from '@/components/Top10Row';
import { CardsGenero } from '@/components/CardsGenero';
import { getCardsGenero } from '@/lib/generosHome';
import { getCardsGeneroSeries } from '@/lib/generosSeries';
import { getTop10, getTop10Series, getTop10Filmes, chaveFranquia, type ItemTop10 } from '@/lib/top10';
import { unicosPorFranquia } from '@/lib/franquia';
import { getTop10Mensal, getRecemChegados, getPorqueAssistiu, getEstreiasNoCatalogo, getSelecaoDoDia, getTerminarSaga, getGenerosFavoritos, getPorClima, getProgramacoes, type Programacao } from '@/lib/homeExtras';
import { formatarTituloSecao } from '@/lib/titulos';
import { normalizar } from '@/lib/categorias';
import { getColecoes, type ItemColecao } from '@/lib/colecoes';
import { Fragment } from 'react';
import { contarFilmesDeCategorias } from '@/lib/contagens';
import { getTopCasa } from '@/lib/topCasa';
import { getFilmesIndisponiveis } from '@/lib/indisponiveis';
import { ContinuarRow } from '@/components/ContinuarRow';
import type { Cinema, HomeSection } from '@/lib/types';

// Limite de tempo da função serverless (plano gratuito da Vercel).
export const maxDuration = 30;

interface ItemContinuar {
  id: string;
  href: string;
  poster: string | null;
  titulo: string;
  ano: number | null;
  rating: number | null;
  tmdbId?: number | null;
  tipo?: 'movie' | 'series';
  categoria?: string | null;
  fundo?: string | null;
  descricao?: string | null;
  trailer?: string | null;
  progresso?: number | null;
  restanteMin?: number | null;
  totalMin?: number | null;
  rotulo?: string | null;
  chaves?: string[];
}

// "Continuar assistindo" guarda cada título por no MÁXIMO 4 dias; passado
// esse prazo o registro é apagado automaticamente (a cada abertura da Home).
const DIAS_CONTINUAR = 4;

async function getContinuarAssistindo(): Promise<ItemContinuar[]> {
  // Lê user_progress do usuário logado. content_id positivo = filme
  // (tabela cinema); negativo = episódio (tabela episodios, id invertido
  // para não confundir com filme de mesmo número).
  const { data: userData } = await supabaseServer.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) return [];

  const limite = new Date(Date.now() - DIAS_CONTINUAR * 24 * 60 * 60 * 1000).toISOString();

  // Histórico guarda 90 dias (limpeza do próprio usuário); 'Continuar assistindo' usa só os últimos 4.
  const perfilId = perfilIdServidor();
  // limpeza só em ~1 de cada 10 aberturas (economiza chamadas)
  if (Math.random() < 0.1) await supabaseServer.from('user_progress').delete().eq('user_id', userId).lt('last_watched', new Date(Date.now() - 90 * 86400000).toISOString());

  const { data: bruto } = await supabaseServer
    .from('user_progress')
    .select('content_id,watched_time,duration,last_watched')
    .eq('user_id', userId)
    .eq('perfil_id', perfilId)
    .gte('last_watched', limite)
    .order('last_watched', { ascending: false })
    .limit(24);
  // Sem coluna "terminou": considera concluído quem passou de 95%.
  const progresso = (bruto || [])
    .filter((p) => !(Number(p.duration) > 0 && Number(p.watched_time) / Number(p.duration) > 0.95))
    .slice(0, 16);

  if (!progresso || progresso.length === 0) return [];

  // Consultas em LOTE (no máximo 4 no total), em vez de uma por título —
  // economiza chamadas do plano gratuito do Supabase.
  const idsFilmes: number[] = [];
  const idsEpisodios: number[] = [];
  for (const p of progresso.slice(0, 16)) {
    const n = Number(p.content_id);
    if (Number.isNaN(n)) continue;
    if (n >= 0) idsFilmes.push(n);
    else idsEpisodios.push(-n);
  }

  const [resFilmes, resEpisodios] = await Promise.all([
    idsFilmes.length
      ? supabasePublic.from('cinema').select(COLS_CINEMA_LISTA).in('id', idsFilmes)
      : Promise.resolve({ data: [] as Record<string, any>[] }),
    idsEpisodios.length
      ? supabasePublic.from('episodios').select('id_n, numero_episodio, temporadas(serie_id)').in('id_n', idsEpisodios)
      : Promise.resolve({ data: [] as Record<string, any>[] })
  ]);
  const filmes = new Map<number, Record<string, any>>((resFilmes.data || []).map((f: any) => [f.id, f]));
  const episodios = new Map<number, number>();
  const numerosEp = new Map<number, number>();
  for (const e of (resEpisodios.data || []) as any[]) {
    const serieId = e?.temporadas?.serie_id;
    if (serieId) episodios.set(e.id_n, serieId);
    if (e?.numero_episodio != null) numerosEp.set(e.id_n, Number(e.numero_episodio));
  }
  const idsSeries = Array.from(new Set(episodios.values()));
  const { data: seriesData } = idsSeries.length
    ? await supabasePublic.from('series').select(COLS_SERIE_LISTA).in('id_n', idsSeries)
    : { data: [] as Record<string, any>[] };
  const series = new Map<number, Record<string, any>>((seriesData || []).map((s: any) => [s.id_n, s]));

  const pct = (p: { watched_time: unknown; duration: unknown }) => (Number(p.duration) > 0 ? Math.min(100, (Number(p.watched_time) / Number(p.duration)) * 100) : null);
  const tempos = (p: { watched_time: unknown; duration: unknown }) => {
    const d = Number(p.duration);
    if (!(d > 0)) return { restanteMin: null, totalMin: null };
    return { restanteMin: Math.max(1, Math.ceil((d - Number(p.watched_time)) / 60)), totalMin: Math.round(d / 60) };
  };
  const itens: ItemContinuar[] = [];
  const seriesVistas = new Set<number>();

  for (const p of progresso) {
    if (itens.length >= 3) break; // só 3: a seção é de algo inacabado, não uma fileira comum
    const idNum = Number(p.content_id);
    if (Number.isNaN(idNum)) continue;

    if (idNum >= 0) {
      const filme = filmes.get(idNum);
      if (filme) {
        itens.push({
          id: `c-${filme.id}`,
          href: `/filmes/${filme.id}/assistir`,
          poster: filme.poster || filme.banner,
          titulo: filme.titulo,
          ano: filme.year,
          rating: filme.rating,
          tmdbId: filme.tmdb_id,
          tipo: 'movie',
          categoria: filme.category || filme.genre,
          fundo: filme.backdrop || filme.banner,
          descricao: filme.description,
          trailer: filme.trailer,
          progresso: pct(p),
          chaves: [String(p.content_id)],
          ...tempos(p)
        });
      }
      continue;
    }

    const episodioId = -idNum;
    const serieId = episodios.get(episodioId);
    if (!serieId || seriesVistas.has(serieId)) continue;
    const serie = series.get(serieId);
    if (!serie) continue;
    seriesVistas.add(serieId);
    itens.push({
      id: `s-${serieId}-${episodioId}`,
      href: `/series/${serieId}/assistir/${episodioId}`,
      poster: serie.poster || serie.capa || serie.banner,
      titulo: serie.titulo || '',
      ano: serie.ano,
      rating: serie.rating,
      tmdbId: serie.tmdb_id,
      tipo: 'series',
      categoria: serie.genero,
      fundo: serie.banner,
      descricao: serie.descricao,
      trailer: serie.trailer,
      progresso: pct(p),
      chaves: [String(p.content_id)],
      ...tempos(p),
      rotulo: numerosEp.has(episodioId) ? `Episódio ${numerosEp.get(episodioId)}` : 'Série'
    });
  }
  // Remover uma série tira TODOS os episódios dela do "continuar", senão o anterior reapareceria.
  for (const it of itens) {
    if (!it.id.startsWith('s-')) continue;
    const sid = Number(it.id.split('-')[1]);
    for (const p of progresso) {
      const n = Number(p.content_id);
      if (n < 0 && episodios.get(-n) === sid && !it.chaves!.includes(String(p.content_id))) it.chaves!.push(String(p.content_id));
    }
  }
  return itens;
}

// A tabela home_sections do seu banco tem outras colunas (title,
// is_active, order_index...) das que a Home esperava (titulo, ativo,
// posicao...), então a Home monta as seções a partir das categorias
// reais de filmes. Se um dia a tabela tiver o formato esperado, ela
// continua valendo.
const SECOES_PADRAO = [
  'Lançamento 2026',
  'Ação',
  'Comédia',
  'Animação',
  'Aventura',
  'Drama',
  'Ficção',
  'Suspense',
  'Terror',
  'Romance',
  'Crime',
  'Família'
];

function secoesPadrao(): HomeSection[] {
  return SECOES_PADRAO.map((c, i) => ({
    id: `padrao-${i}`,
    titulo: c,
    categorias: [c],
    fonte: 'cinema',
    tmdb_endpoint: null,
    layout: 'row',
    limite: 8,
    ordenacao: 'random',
    posicao: i,
    ativo: true
  }));
}

// As seções da Home são iguais para todo mundo: ficam 2 min em cache (1 consulta a cada 2 min, não 1 por abertura).
const lerSecoesBanco = unstable_cache(async () => {
  const { data, error } = await supabasePublic
    .from('home_sections')
    .select('*')
    .eq('ativo', true)
    .order('posicao', { ascending: true });
  return { data: data || [], erro: !!error };
}, ['home-sections-v1'], { revalidate: 120 });

async function getSections(): Promise<HomeSection[]> {
  const { data, erro: error } = await lerSecoesBanco();
  const agora = new Date();
  const naJanela = (x: any) => {
    if (x.data_inicio && new Date(x.data_inicio) > agora) return false;
    if (x.data_fim && new Date(x.data_fim) < agora) return false;
    return true;
  };
  const validas = (data || []).filter((x: HomeSection) => x && x.titulo && Array.isArray(x.categorias) && naJanela(x));
  return error || validas.length === 0 ? secoesPadrao() : validas;
}

async function getSectionItems(section: HomeSection, jaUsados: Set<number>, franquiasUsadas: Set<string>): Promise<Cinema[]> {
  // Amostra ALEATÓRIA de verdade do catálogo inteiro (qualquer posição,
  // 100 mil+ títulos): a cada carregamento/retorno à Home sai um
  // conjunto diferente, respeitando as categorias configuradas na
  // seção. IDs já usados em outra seção desta mesma carga são
  // excluídos — nunca repete capa entre seções.
  const QTD = 8; // Home: sempre 8 capas por seção.

  // Seção de LANÇAMENTO: os filmes novos (categoria Lançamento, ano 2025 ou mais) vêm
  // primeiro, do cadastrado mais recentemente para o mais antigo; o que faltar para
  // completar as 8 capas é preenchido pelos já salvos (sorteio, como nas outras seções).
  let prioritarios: Cinema[] = [];
  if (section.categorias.some((c) => /lan[cç]amento/i.test(c))) {
    const { data } = await supabasePublic
      .from('cinema')
      .select(COLS_CINEMA_LISTA)
      .eq('type', 'movie')
      .ilike('category', '%lançamento%')
      .gte('year', 2025)
      .order('created_at', { ascending: false, nullsFirst: false })
      .order('year', { ascending: false })
      .limit(QTD * 2);
    prioritarios = ((data || []) as Cinema[]).filter((c) => !jaUsados.has(c.id)).slice(0, QTD);
  } else if (section.categorias.length > 0) {
    // Demais seções: as chegadas dos últimos 14 dias nessa categoria abrem a linha (até 3), uma por franquia.
    const filtro = section.categorias.map((c) => `category.ilike.%${String(c).replace(/[,()]/g, ' ')}%`).join(',');
    const { data } = await supabasePublic
      .from('cinema')
      .select(COLS_CINEMA_LISTA)
      .eq('type', 'movie')
      .or(filtro)
      .gte('created_at', new Date(Date.now() - 14 * 86_400_000).toISOString())
      .order('created_at', { ascending: false })
      .limit(8);
    const mortos = new Set<number>(await getFilmesIndisponiveis().catch(() => [] as number[]));
    prioritarios = unicosPorFranquia(((data || []) as Cinema[]).filter((c) => !jaUsados.has(c.id) && !mortos.has(Number(c.id))), franquiasUsadas, 3);
  }

  const ehLancamento = section.categorias.some((c) => /lan[cç]amento/i.test(c));
  const idsPrioritarios = new Set<number>([...Array.from(jaUsados), ...prioritarios.map((p) => p.id)]);
  let complemento: Cinema[] = [];
  if (prioritarios.length < QTD) {
    const faltam = QTD - prioritarios.length;
    if (ehLancamento) {
      // Lançamentos podem ter sequências juntas.
      complemento = await amostrarCinema(supabaseServer, { quantidade: faltam, tipo: 'movie', categorias: section.categorias, excluirIds: idsPrioritarios });
    } else {
      // Demais seções: UMA capa por franquia (sem Toy Story 1, 2, 3 na mesma home).
      const excluir = new Set(idsPrioritarios);
      for (let tentativa = 0; tentativa < 3 && complemento.length < faltam; tentativa++) {
        const lote = await amostrarCinema(supabaseServer, { quantidade: faltam * 3, tipo: 'movie', categorias: section.categorias, excluirIds: excluir });
        if (lote.length === 0) break;
        lote.forEach((l) => excluir.add(l.id));
        complemento.push(...unicosPorFranquia(lote, franquiasUsadas, faltam - complemento.length));
      }
    }
  }
  const itens = [...prioritarios, ...complemento];
  itens.forEach((i) => {
    jaUsados.add(i.id);
    franquiasUsadas.add(chaveFranquia(i.titulo));
  });
  return itens;
}

async function getHeroes(featuredSection: HomeSection | undefined, infantil: boolean): Promise<Cinema[]> {
  // Banner hero: 40 títulos sorteados do catálogo todo (respeitando a
  // seção 'featured' se houver). Em modo infantil nunca sorteia
  // categoria adulta.
  const categorias =
    featuredSection && !(infantil && featuredSection.categorias.some((c) => contemTermoAdulto(c)))
      ? featuredSection.categorias
      : null;

  let data = await amostrarCinema(supabaseServer, { quantidade: 12, tipo: 'movie', categorias });
  if (data.length === 0 && categorias) {
    data = await amostrarCinema(supabaseServer, { quantidade: 12, tipo: 'movie' });
  }
  return infantil ? filtrarConteudoAdulto(data) : data;
}

export const dynamic = 'force-dynamic';

function SecaoColecao({ titulo, itens }: { titulo: string; itens: ItemColecao[] }) {
  return (
    <section className="secao-tela-cheia py-6 md:py-4">
      <h2 className="text-[1.25rem] md:text-[1.5rem] lg:text-[1.75rem] font-heading font-bold text-white mb-4 px-3 relative z-[101] pointer-events-none [text-shadow:0_2px_8px_rgba(0,0,0,0.95)]">
        {formatarTituloSecao(titulo)}
      </h2>
      <HorizontalRow items={itens.slice(0, 16)} />
    </section>
  );
}

export default async function HomePage() {
  const infantil = cookies().get(COOKIE_FILTRO_ADULTO)?.value === 'true';

  const todasSecoes = await getSections();
  const secaoFeatured = todasSecoes.find((s) => s.layout === 'featured');
  const secoesLinha = todasSecoes
    .filter((s) => s.layout !== 'featured')
    // Modo infantil (Agente de Perfil): a seção inteira some se a
    // categoria configurada for de conteúdo adulto.
    .filter((s) => !infantil || !s.categorias.some((c) => contemTermoAdulto(c)));

  // As seções são resolvidas em SEQUÊNCIA (não em paralelo) de
  // propósito — é isso que permite cada uma "reservar" os IDs que já
  // usou (jaUsadosNaHome) pra próxima seção nunca repetir a mesma capa.
  const jaUsadosNaHome = new Set<number>();
  const franquiasNaHome = new Set<string>();
  async function resolverSecoesEmSequencia() {
    const resultado: { section: HomeSection; items: Cinema[]; total: number }[] = [];
    for (const s of secoesLinha) {
      // a contagem roda junto com a busca das capas (antes esperava uma pela outra)
      const [items, total] = await Promise.all([getSectionItems(s, jaUsadosNaHome, franquiasNaHome), contarFilmesDeCategorias(s.categorias)]);
      resultado.push({ section: s, items: infantil ? filtrarConteudoAdulto(items) : items, total });
    }
    return resultado;
  }

  const [heroesBase, sectionData, continuarAssistindo, top10Bruto, top10SeriesBruto, top10FilmesBruto, colecoesBrutas, top10Mensal, recemChegados, programacoes] = await Promise.all([
    getHeroes(secaoFeatured, infantil),
    resolverSecoesEmSequencia(),
    getContinuarAssistindo(),
    getTop10().catch(() => [] as ItemTop10[]),
    getTop10Series().catch(() => [] as ItemTop10[]),
    getTop10Filmes().catch(() => [] as ItemTop10[]),
    // Seções temáticas (livros, prisão, prêmios...) não aparecem no modo infantil.
    infantil ? Promise.resolve([]) : getColecoes().catch(() => []),
    getTop10Mensal().catch(() => [] as ItemTop10[]),
    getRecemChegados().catch(() => []),
    getProgramacoes().catch(() => [] as Programacao[])
  ]);
  // Estes blocos eram aguardados um a um (cada um esperava o anterior): agora saem todos juntos.
  const [recomendados, saga, curtos, familia, porqueAssistiu, estreias, generosFav, topCasaBruto, climaChorar, climaRir, climaSuspense] = await Promise.all([
    getHomeRecommendations(null, 8),
    infantil ? Promise.resolve(null) : getTerminarSaga(perfilIdServidor()).catch(() => null),
    infantil ? Promise.resolve([]) : getSelecaoDoDia('curtos').catch(() => []),
    infantil ? Promise.resolve([]) : getSelecaoDoDia('familia').catch(() => []),
    getPorqueAssistiu(perfilIdServidor()).catch(() => null),
    infantil ? Promise.resolve([]) : getEstreiasNoCatalogo().catch(() => []),
    getGenerosFavoritos(perfilIdServidor()).catch(() => null),
    infantil ? Promise.resolve([] as ItemTop10[]) : getTopCasa().catch(() => [] as ItemTop10[]),
    infantil ? Promise.resolve(null) : getPorClima('chorar').catch(() => null),
    infantil ? Promise.resolve(null) : getPorClima('rir').catch(() => null),
    infantil ? Promise.resolve(null) : getPorClima('suspense').catch(() => null)
  ]);
  const colecoes = colecoesBrutas;
  const colecaoBuscas = colecoes.find((c) => c.id === 'principais-buscas');
  const outrasColecoes = colecoes.filter((c) => c.id !== 'principais-buscas');
  // Todas as listas Top 10 são DIVERSIFICADAS: nenhum título (nem saga/franquia)
  // aparece em mais de uma lista, e cada lista fica com 10 diferentes.
  const filmesMortos = new Set<number>(await getFilmesIndisponiveis().catch(() => [] as number[]));
  const usadosTop10 = new Set<string>();
  const franquiasTop10 = new Set<string>();
  const compor = (lista: ItemTop10[]): ItemTop10[] => {
    const escolhidos: ItemTop10[] = [];
    for (const item of lista) {
      if (escolhidos.length >= 10) break;
      if (item.tipo !== 'series' && filmesMortos.has(Number(item.id))) continue;
      const chaveItem = `${item.tipo}-${item.id}`;
      const franquia = chaveFranquia(item.titulo);
      if (usadosTop10.has(chaveItem) || franquiasTop10.has(franquia)) continue;
      escolhidos.push(item);
    }
    escolhidos.forEach((item) => {
      usadosTop10.add(`${item.tipo}-${item.id}`);
      franquiasTop10.add(chaveFranquia(item.titulo));
    });
    return escolhidos.map((item, idx) => ({ ...item, posicao: idx + 1 }));
  };
  const top10 = compor(infantil ? top10Bruto.filter((t) => !contemTermoAdulto(t.categoria)) : top10Bruto);
  const top10Series = compor(infantil ? [] : top10SeriesBruto);
  const top10Filmes = compor(infantil ? [] : top10FilmesBruto);
  const top10Cinema = compor(top10Mensal);
  const topCasa = topCasaBruto.length >= 3 ? topCasaBruto : [];

  const heroes = await enrichHeroes(heroesBase);
  const [cardsGenero, cardsGeneroSeries] = infantil ? [[], []] : await Promise.all([getCardsGenero(), getCardsGeneroSeries()]);

  const rows = [...sectionData];
  const agora = Date.now();

  // Programação (tabela secoes_programadas): aparece/some na data e hora
  // definidas no Supabase e pode ganhar destaque.
  const regraDa = (titulo: string) => {
    const regras = programacoes.filter((r) => normalizar(titulo).includes(normalizar(r.chave)));
    if (regras.length === 0) return { visivel: true, destaque: null as string | null };
    const visivel = regras.some(
      (r) =>
        (!r.exibir_de || agora >= new Date(r.exibir_de).getTime()) &&
        (!r.exibir_ate || agora < new Date(r.exibir_ate).getTime())
    );
    return { visivel, destaque: regras.find((r) => r.destaque)?.destaque ?? null };
  };

  type Bloco = { chave: string; titulo: string; node: React.ReactNode };
  const blocos: Bloco[] = [];
  const secaoTop10 = (chave: string, titulo: string, itens: ItemTop10[], extra?: string) =>
    itens.length > 0 ? (
      <section key={chave} className="secao-tela-cheia py-6 md:py-4">
        <h2 className="text-[1.25rem] md:text-[1.5rem] lg:text-[1.75rem] font-heading font-bold text-white mb-4 px-3 relative z-[101] pointer-events-none [text-shadow:0_2px_8px_rgba(0,0,0,0.95)]">
          {titulo}
          {extra && <span className="ml-3 text-[0.55em] font-sans font-semibold text-gold align-middle">{extra}</span>}
        </h2>
        <Top10Row items={itens} />
      </section>
    ) : null;

  rows.forEach(({ section, items, total }, i) => {
    const regra = regraDa(section.titulo);
    if (regra.visivel) {
      blocos.push({
        chave: section.id,
        titulo: section.titulo,
        node: <HomeSectionRow key={section.id} titulo={section.titulo} items={items} total={total} destaque={regra.destaque} />
      });
    }
    if (i === 2 && recomendados.length > 0) {
      blocos.push({
        chave: 'ia',
        titulo: 'Escolhido para você',
        node: (
          <section key="ia" className="secao-tela-cheia py-6 md:py-4">
            <div className="flex items-center gap-2 mb-4 px-3 relative z-[101] pointer-events-none">
              <i className="ti ti-sparkles text-gold text-base" aria-hidden="true" />
              <h2 className="text-[1.25rem] md:text-[1.5rem] lg:text-[1.75rem] font-heading font-bold text-white">Escolhido para Você</h2>
            </div>
            <HorizontalRow
              items={recomendados.map((item) => ({
                id: item.id,
                href: `/filmes/${item.id}`,
                poster: item.poster || item.banner,
                titulo: item.titulo,
                ano: item.year,
                rating: item.rating,
                trailer: item.trailer,
                duracao: item.duration,
                descricao: item.description,
                tmdbId: item.tmdb_id,
                tipo: 'movie',
                categoria: item.category || item.genre,
                fundo: item.backdrop || item.banner
              }))}
            />
            <p className="text-[0.625rem] text-textmuted mt-2 px-3">Indicações geradas apenas com títulos do seu catálogo.</p>
          </section>
        )
      });
    }
  });

  const secaoExtra = (chave: string, titulo: string, itens: any[], pos: number) =>
    blocos.splice(Math.min(pos, blocos.length), 0, {
      chave,
      titulo,
      node: (
        <section key={chave} className="secao-tela-cheia py-6 md:py-4">
          <h2 className="text-[1.25rem] md:text-[1.5rem] lg:text-[1.75rem] font-heading font-bold text-white mb-4 px-3 relative z-[101] pointer-events-none [text-shadow:0_2px_8px_rgba(0,0,0,0.95)]">
            {titulo}
          </h2>
          <HorizontalRow items={itens} />
        </section>
      )
    });
  if (estreias.length >= 3) secaoExtra('estreias', 'Estreias do cinema no seu catálogo', estreias, 4);
  if (saga) secaoExtra('terminar-saga', saga.titulo, saga.itens, 2);
  if (curtos.length >= 4) secaoExtra('curtos-hoje', 'Curtos para hoje (até 1h35)', curtos, 5);
  if (familia.length >= 4) secaoExtra('para-familia', 'Para ver em família', familia, 7);
  if (generosFav) secaoExtra('generos-favoritos', generosFav.titulo, generosFav.itens, 3);
  if (climaRir) secaoExtra('clima-rir', climaRir.titulo, climaRir.itens, 8);
  if (climaChorar) secaoExtra('clima-chorar', climaChorar.titulo, climaChorar.itens, 11);
  if (climaSuspense) secaoExtra('clima-suspense', climaSuspense.titulo, climaSuspense.itens, 14);

  if (porqueAssistiu) {
    blocos.splice(Math.min(1, blocos.length), 0, {
      chave: 'porque-assistiu',
      titulo: porqueAssistiu.titulo,
      node: (
        <section key="porque-assistiu" className="secao-tela-cheia py-6 md:py-4">
          <h2 className="text-[1.25rem] md:text-[1.5rem] lg:text-[1.75rem] font-heading font-bold text-white mb-4 px-3 relative z-[101] pointer-events-none [text-shadow:0_2px_8px_rgba(0,0,0,0.95)]">
            {porqueAssistiu.titulo}
          </h2>
          <HorizontalRow items={porqueAssistiu.itens} />
        </section>
      )
    });
  }

  // Seções temáticas (TMDB × seu banco): uma a cada 3 blocos.
  if (!infantil) {
    outrasColecoes.forEach((c, i) => {
      const pos = Math.min(blocos.length, 3 + i * 4);
      blocos.splice(pos, 0, {
        chave: c.id,
        titulo: c.titulo,
        node: <SecaoColecao key={c.id} titulo={c.titulo} itens={c.itens} />
      });
    });
  }

  // Inserções com posição pedida: logo ABAIXO da seção cujo nome contém
  // o trecho. Se a seção não existir, a nova entra no fim.
  const contagemPorAncora: Record<string, number> = {};
  const inserirDepois = (ancora: string | null, bloco: Bloco | null) => {
    if (!bloco) return;
    const idx = ancora ? blocos.findIndex((b) => normalizar(b.titulo).includes(normalizar(ancora))) : -1;
    if (idx < 0) {
      blocos.push(bloco);
      return;
    }
    const extras = (contagemPorAncora[ancora!] = (contagemPorAncora[ancora!] || 0) + 1);
    blocos.splice(idx + extras, 0, bloco);
  };

  const novoBloco = (chave: string, titulo: string, node: React.ReactNode | null): Bloco | null =>
    node ? { chave, titulo, node } : null;

  if (!infantil) {
    inserirDepois('dinheiro importa', novoBloco('top10-series', 'Top 10 Séries', secaoTop10('top10-series', 'Top 10 Séries', top10Series, 'nos grandes streamings')));
    inserirDepois('celebrando o natal', colecaoBuscas ? novoBloco('buscas', colecaoBuscas.titulo, <SecaoColecao key="buscas" titulo={colecaoBuscas.titulo} itens={colecaoBuscas.itens} />) : null);
    inserirDepois('romances inspiradores', novoBloco('top10-cinema', 'Top 10 Filmes do Cinema em Casa', secaoTop10('top10-cinema', 'Top 10 Filmes do Cinema em Casa', top10Cinema, 'do mês')));
    inserirDepois('celebrando o natal', novoBloco('top10-casa', 'Top 10 na sua casa', secaoTop10('top10-casa', 'Top 10 na sua casa', topCasa, 'o que vocês mais assistiram')));
    inserirDepois(null, novoBloco('top10-filmes', 'Top 10 Filmes', secaoTop10('top10-filmes', 'Top 10 Filmes', top10Filmes, 'nos grandes streamings')));
  }
  inserirDepois(
    'como e bom ser crianca',
    recemChegados.length > 0
      ? novoBloco(
          'recem-chegados',
          'Recém Chegados',
          (
            <section key="recem-chegados" className="secao-tela-cheia py-6 md:py-4">
              <h2 className="text-[1.25rem] md:text-[1.5rem] lg:text-[1.75rem] font-heading font-bold text-white mb-4 px-3 relative z-[101] pointer-events-none [text-shadow:0_2px_8px_rgba(0,0,0,0.95)]">
                Recém Chegados
                <span className="ml-3 text-[0.55em] font-sans font-semibold text-gold align-middle">últimos 7 dias</span>
              </h2>
              <HorizontalRow
                items={recemChegados
                  .filter((r) => !infantil || !contemTermoAdulto(r.categoria))
                  .map((r) => ({ ...r, tipo: r.tipo as 'movie' | 'series' }))}
              />
            </section>
          )
        )
      : null
  );

  return (
    <div className="pagina-com-hero">
      {heroes.length > 0 && (
        <div className="relative md:sticky md:top-0 z-[110] md:h-[var(--hero-h)]" data-hero-fixo>
          <HeroBanner heroes={heroes} />
          <div className="absolute top-0 inset-x-0 z-20 pt-3 pb-8 bg-gradient-to-b from-black/70 to-transparent md:pl-[112px] pointer-events-none [&>*]:pointer-events-auto">
            <Saudacao />
            <RetomarOutroAparelho />
          </div>
        </div>
      )}


      {continuarAssistindo.length > 0 && (
        <section className="secao-tela-cheia py-6 md:py-4">
          <h2 className="text-[1.25rem] md:text-[1.5rem] lg:text-[1.75rem] font-heading font-bold text-white mb-4 px-3 relative z-[101] pointer-events-none [text-shadow:0_2px_8px_rgba(0,0,0,0.95)]">
            Continuar Assistindo
          </h2>
          <ContinuarRow items={continuarAssistindo} />
        </section>
      )}

      {secaoTop10('top10-momento', 'Top 10 do Momento', top10, 'nos grandes streamings')}

      <CardsGenero cards={cardsGenero} />

      {blocos.slice(0, 4).map((b) => (
        <Fragment key={b.chave}>{b.node}</Fragment>
      ))}

      <CardsGenero cards={cardsGeneroSeries} titulo="Séries por gênero" base="/series/genero" unidade="séries" />

      {blocos.slice(4).map((b) => (
        <Fragment key={b.chave}>{b.node}</Fragment>
      ))}
    </div>
  );
}
