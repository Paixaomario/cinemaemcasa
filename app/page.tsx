import { supabaseServer } from '@/lib/supabase/server';
import { getHomeRecommendations } from '@/lib/recommendations';
import { enrichHeroes } from '@/lib/heroEnrichment';
import { amostrarCinema } from '@/lib/amostraAleatoria';
import { filtrarConteudoAdulto, contemTermoAdulto, COOKIE_PERFIL_INFANTIL } from '@/lib/kidsMode';
import { cookies } from 'next/headers';
import { HomeSectionRow } from '@/components/HomeSectionRow';
import { HeroBanner } from '@/components/HeroBanner';
import { HorizontalRow } from '@/components/HorizontalRow';
import type { Cinema, HomeSection } from '@/lib/types';

interface ItemContinuar {
  id: string;
  href: string;
  poster: string | null;
  titulo: string;
  ano: number | null;
  rating: number | null;
}

async function getContinuarAssistindo(): Promise<ItemContinuar[]> {
  // Agente de Home: seção "Continuar assistindo" — SEMPRE a primeira,
  // lida da tabela view_progress do usuário logado. Cada content_id
  // pode ser um filme (tabela cinema) ou um episódio (tabela
  // episodios); tenta resolver nas duas, na ordem.
  const { data: userData } = await supabaseServer.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) return [];

  const { data: progresso } = await supabaseServer
    .from('view_progress')
    .select('*')
    .eq('user_id', userId)
    .eq('is_finished', false)
    .order('updated_at', { ascending: false })
    .limit(8);

  if (!progresso || progresso.length === 0) return [];

  const itens: ItemContinuar[] = [];
  for (const p of progresso) {
    const idNum = Number(p.content_id);
    if (Number.isNaN(idNum)) continue;

    const { data: filme } = await supabaseServer.from('cinema').select('*').eq('id', idNum).maybeSingle();
    if (filme) {
      itens.push({
        id: `c-${filme.id}`,
        href: `/filmes/${filme.id}/assistir`,
        poster: filme.poster || filme.banner,
        titulo: filme.titulo,
        ano: filme.year,
        rating: filme.rating
      });
      continue;
    }

    const { data: episodio } = await supabaseServer
      .from('episodios')
      .select('*, temporadas(serie_id)')
      .eq('id_n', idNum)
      .maybeSingle();
    if (episodio) {
      const serieId = (episodio as unknown as { temporadas?: { serie_id: number } }).temporadas?.serie_id;
      itens.push({
        id: `e-${episodio.id_n}`,
        href: serieId ? `/series/${serieId}/assistir/${episodio.id_n}` : '#',
        poster: episodio.imagem_342 || episodio.banner,
        titulo: episodio.titulo || '',
        ano: null,
        rating: null
      });
    }
  }
  return itens;
}

async function getSections(): Promise<HomeSection[]> {
  const { data } = await supabaseServer
    .from('home_sections')
    .select('*')
    .eq('ativo', true)
    .order('posicao', { ascending: true });
  return data || [];
}

async function getSectionItems(section: HomeSection, jaUsados: Set<number>): Promise<Cinema[]> {
  // Amostra ALEATÓRIA de verdade do catálogo inteiro (qualquer posição,
  // 100 mil+ títulos): a cada carregamento/retorno à Home sai um
  // conjunto diferente, respeitando as categorias configuradas na
  // seção. IDs já usados em outra seção desta mesma carga são
  // excluídos — nunca repete capa entre seções.
  return amostrarCinema(supabaseServer, {
    quantidade: section.limite || 5,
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
    const resultado: { section: HomeSection; items: Cinema[] }[] = [];
    for (const s of secoesLinha) {
      const items = await getSectionItems(s, jaUsadosNaHome);
      resultado.push({ section: s, items: infantil ? filtrarConteudoAdulto(items) : items });
    }
    return resultado;
  }

  const [heroesBase, sectionData, continuarAssistindo] = await Promise.all([
    getHeroes(secaoFeatured, infantil),
    resolverSecoesEmSequencia(),
    getContinuarAssistindo()
  ]);

  // Agente de indicações por IA: sempre a 4ª seção, restrita ao catálogo próprio.
  // Já filtra termos adultos por padrão (ver lib/recommendations.ts),
  // independente do modo infantil.
  const recomendados = await getHomeRecommendations(null, 5);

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
        <section className="secao-tela-cheia py-4">
          <h2 className="text-[20px] md:text-[24px] lg:text-[28px] font-heading font-bold text-white mb-3 px-3">
            Continuar assistindo
          </h2>
          <HorizontalRow items={continuarAssistindo} />
        </section>
      )}

      {beforeAI.map(({ section, items }) => (
        <HomeSectionRow key={section.id} titulo={section.titulo} items={items} />
      ))}

      {recomendados.length > 0 && (
        <section className="secao-tela-cheia py-4">
          <div className="flex items-center gap-2 mb-3 px-3">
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

      {afterAI.map(({ section, items }) => (
        <HomeSectionRow key={section.id} titulo={section.titulo} items={items} />
      ))}
    </div>
  );
}
