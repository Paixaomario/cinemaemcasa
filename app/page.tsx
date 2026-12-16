import { supabaseServer } from '@/lib/supabase/server';
import { getHomeRecommendations } from '@/lib/recommendations';
import { enrichHeroes } from '@/lib/heroEnrichment';
import { amostrarCinema } from '@/lib/amostraAleatoria';
import { filtrarConteudoAdulto, contemTermoAdulto, COOKIE_PERFIL_INFANTIL } from '@/lib/kidsMode';
import { cookies } from 'next/headers';
import { HomeSectionRow } from '@/components/HomeSectionRow';
import { HeroBanner } from '@/components/HeroBanner';
import { HorizontalRow } from '@/components/HorizontalRow';
import { Top10Row } from '@/components/Top10Row';
import { getTop10, getTop10Series } from '@/lib/top10';
import { getColecoes, type ItemColecao } from '@/lib/colecoes';
import { Fragment } from 'react';
import { contarFilmesDeCategorias } from '@/lib/contagens';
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

  // Limpeza automática dos registros com mais de 4 dias (só do próprio usuário).
  await supabaseServer.from('user_progress').delete().eq('user_id', userId).lt('last_watched', limite);

  const { data: bruto } = await supabaseServer
    .from('user_progress')
    .select('content_id,watched_time,duration,last_watched')
    .eq('user_id', userId)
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
      ? supabaseServer.from('cinema').select('*').in('id', idsFilmes)
      : Promise.resolve({ data: [] as Record<string, any>[] }),
    idsEpisodios.length
      ? supabaseServer.from('episodios').select('id_n, temporadas(serie_id)').in('id_n', idsEpisodios)
      : Promise.resolve({ data: [] as Record<string, any>[] })
  ]);
  const filmes = new Map<number, Record<string, any>>((resFilmes.data || []).map((f: any) => [f.id, f]));
  const episodios = new Map<number, number>();
  for (const e of (resEpisodios.data || []) as any[]) {
    const serieId = e?.temporadas?.serie_id;
    if (serieId) episodios.set(e.id_n, serieId);
  }
  const idsSeries = Array.from(new Set(episodios.values()));
  const { data: seriesData } = idsSeries.length
    ? await supabaseServer.from('series').select('*').in('id_n', idsSeries)
    : { data: [] as Record<string, any>[] };
  const series = new Map<number, Record<string, any>>((seriesData || []).map((s: any) => [s.id_n, s]));

  const itens: ItemContinuar[] = [];
  const seriesVistas = new Set<number>();

  for (const p of progresso) {
    if (itens.length >= 8) break;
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
          trailer: filme.trailer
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
      trailer: serie.trailer
    });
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

async function getSections(): Promise<HomeSection[]> {
  const { data, error } = await supabaseServer
    .from('home_sections')
    .select('*')
    .eq('ativo', true)
    .order('posicao', { ascending: true });
  const validas = (data || []).filter((x: HomeSection) => x && x.titulo && Array.isArray(x.categorias));
  return error || validas.length === 0 ? secoesPadrao() : validas;
}

async function getSectionItems(section: HomeSection, jaUsados: Set<number>): Promise<Cinema[]> {
  // Amostra ALEATÓRIA de verdade do catálogo inteiro (qualquer posição,
  // 100 mil+ títulos): a cada carregamento/retorno à Home sai um
  // conjunto diferente, respeitando as categorias configuradas na
  // seção. IDs já usados em outra seção desta mesma carga são
  // excluídos — nunca repete capa entre seções.
  return amostrarCinema(supabaseServer, {
    // Home: sempre 8 capas por seção.
    quantidade: 8,
    tipo: 'movie',
    categorias: section.categorias,
    excluirIds: jaUsados
  }).then((itens) => {
    itens.forEach((i) => jaUsados.add(i.id));
    return itens;
  });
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
      <h2 className="text-[20px] md:text-[24px] lg:text-[28px] font-heading font-bold text-white mb-4 px-3 relative z-[101] pointer-events-none [text-shadow:0_2px_8px_rgba(0,0,0,0.95)]">
        {titulo}
      </h2>
      <HorizontalRow items={itens.slice(0, 16)} />
    </section>
  );
}

export default async function HomePage() {
  const infantil = cookies().get(COOKIE_PERFIL_INFANTIL)?.value === 'true';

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
  async function resolverSecoesEmSequencia() {
    const resultado: { section: HomeSection; items: Cinema[]; total: number }[] = [];
    for (const s of secoesLinha) {
      const items = await getSectionItems(s, jaUsadosNaHome);
      const total = await contarFilmesDeCategorias(s.categorias);
      resultado.push({ section: s, items: infantil ? filtrarConteudoAdulto(items) : items, total });
    }
    return resultado;
  }

  const [heroesBase, sectionData, continuarAssistindo, top10Bruto, top10SeriesBruto, colecoesBrutas] = await Promise.all([
    getHeroes(secaoFeatured, infantil),
    resolverSecoesEmSequencia(),
    getContinuarAssistindo(),
    getTop10().catch(() => []),
    getTop10Series().catch(() => []),
    // Seções temáticas (livros, prisão, prêmios...) não aparecem no modo infantil.
    infantil ? Promise.resolve([]) : getColecoes().catch(() => [])
  ]);
  const top10Series = infantil ? [] : top10SeriesBruto;
  const colecoes = colecoesBrutas;
  const colecaoBuscas = colecoes.find((c) => c.id === 'principais-buscas');
  const outrasColecoes = colecoes.filter((c) => c.id !== 'principais-buscas');
  const top10 = infantil
    ? top10Bruto.filter((t) => !contemTermoAdulto(t.categoria))
    : top10Bruto;

  // Agente de indicações por IA: sempre a 4ª seção, restrita ao catálogo próprio.
  // Já filtra termos adultos por padrão (ver lib/recommendations.ts),
  // independente do modo infantil.
  const recomendados = await getHomeRecommendations(null, 8);

  const heroes = await enrichHeroes(heroesBase);

  const rows = [...sectionData];
  const heroSectionIndex = 3;
  const beforeAI = rows.slice(0, heroSectionIndex);
  const afterAI = rows.slice(heroSectionIndex);

  return (
    <div className="pagina-com-hero">
      {heroes.length > 0 && (
        <div className="md:sticky md:top-0 z-[110] md:h-[var(--hero-h)]" data-hero-fixo>
          <HeroBanner heroes={heroes} />
        </div>
      )}

      {continuarAssistindo.length > 0 && (
        <section className="secao-tela-cheia py-6 md:py-4">
          <h2 className="text-[20px] md:text-[24px] lg:text-[28px] font-heading font-bold text-white mb-4 px-3 relative z-[101] pointer-events-none [text-shadow:0_2px_8px_rgba(0,0,0,0.95)]">
            Continuar assistindo
          </h2>
          <HorizontalRow items={continuarAssistindo} />
        </section>
      )}

      {top10.length > 0 && (
        <section className="secao-tela-cheia py-6 md:py-4">
          <h2 className="text-[20px] md:text-[24px] lg:text-[28px] font-heading font-bold text-white mb-4 px-3 relative z-[101] pointer-events-none [text-shadow:0_2px_8px_rgba(0,0,0,0.95)]">
            Top 10 do momento
            <span className="ml-3 text-[0.55em] font-sans font-semibold text-gold align-middle">
              nos grandes streamings
            </span>
          </h2>
          <Top10Row items={top10} />
        </section>
      )}

      {top10Series.length > 0 && (
        <section className="secao-tela-cheia py-6 md:py-4">
          <h2 className="text-[20px] md:text-[24px] lg:text-[28px] font-heading font-bold text-white mb-4 px-3 relative z-[101] pointer-events-none [text-shadow:0_2px_8px_rgba(0,0,0,0.95)]">
            Top 10 Séries
          </h2>
          <Top10Row items={top10Series} />
        </section>
      )}

      {colecaoBuscas && <SecaoColecao titulo={colecaoBuscas.titulo} itens={colecaoBuscas.itens} />}

      {beforeAI.map(({ section, items, total }) => (
        <HomeSectionRow key={section.id} titulo={section.titulo} items={items} total={total} />
      ))}

      {recomendados.length > 0 && (
        <section className="secao-tela-cheia py-6 md:py-4">
          <div className="flex items-center gap-2 mb-3 px-3 relative z-[101] pointer-events-none">
            <i className="ti ti-sparkles text-gold text-base" aria-hidden="true" />
            <h2 className="text-[20px] md:text-[24px] lg:text-[28px] font-heading font-bold text-white">Escolhido para você</h2>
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
          <p className="text-[10px] text-textmuted mt-2 px-3">
            Indicações geradas apenas com títulos do seu catálogo.
          </p>
        </section>
      )}

      {afterAI.map(({ section, items, total }, i) => (
        <Fragment key={section.id}>
          <HomeSectionRow titulo={section.titulo} items={items} total={total} />
          {/* Uma seção temática a cada 2 categorias, como nos streamings. */}
          {i % 2 === 0 && outrasColecoes[i / 2] && (
            <SecaoColecao titulo={outrasColecoes[i / 2].titulo} itens={outrasColecoes[i / 2].itens} />
          )}
        </Fragment>
      ))}
    </div>
  );
}
