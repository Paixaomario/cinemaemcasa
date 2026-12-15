import { unstable_cache } from 'next/cache';
import { supabasePublic } from '@/lib/supabase/server';
import { CategoryCarousel } from '@/components/CategoryCarousel';
import { HeroBanner } from '@/components/HeroBanner';
import { enrichHeroes } from '@/lib/heroEnrichment';
import { buscarSeriesPorGenero } from '@/lib/catalogoPorCategoria';
import { contarSeriesDoGenero } from '@/lib/contagens';

// Lê TODOS os gêneros distintos, em páginas de 1000 (o Supabase corta
// em 1000 linhas por consulta — sem isso, com milhares de séries,
// gêneros novos nunca apareceriam). Cache de 10 min.
async function lerGeneros(): Promise<string[]> {
  const TAMANHO = 1000;
  const { count } = await supabasePublic
    .from('series')
    .select('id_n', { count: 'exact', head: true })
    .not('genero', 'is', null);
  const paginas = Math.ceil((count ?? 0) / TAMANHO);
  const unicos = new Set<string>();
  for (let ini = 0; ini < paginas; ini += 10) {
    const lote = await Promise.all(
      Array.from({ length: Math.min(10, paginas - ini) }, (_, k) =>
        supabasePublic
          .from('series')
          .select('genero')
          .not('genero', 'is', null)
          .order('id_n', { ascending: true })
          .range((ini + k) * TAMANHO, (ini + k) * TAMANHO + TAMANHO - 1)
      )
    );
    lote.forEach(({ data }) => (data || []).forEach((d) => unicos.add(d.genero as string)));
  }
  // Agente de Séries: categorias em ordem alfabética (pt-BR).
  return Array.from(unicos).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

const getGeneros = unstable_cache(lerGeneros, ['generos-series'], { revalidate: 600 });

// ISR: cache de 5 minutos — evita bater no banco a cada visita.
export const revalidate = 600;

// Agente da página Séries: cada gênero mostra o PRIMEIRO lote (mais
// bem avaliados) já vindo do servidor — o resto é carregado sob
// demanda pelo próprio CategoryCarousel conforme o usuário rola (ver
// /api/categoria), sem limite máximo de itens por categoria.
export default async function SeriesPage() {
  const generos = await getGeneros();
  const grupos = await Promise.all(
    generos.map(async (genero) => {
      const [lote, total] = await Promise.all([buscarSeriesPorGenero(genero, 0), contarSeriesDoGenero(genero)]);
      return { genero, total, ...lote };
    })
  );
  const gruposComItens = grupos.filter((g) => g.items.length > 0);

  const todasSeries = gruposComItens.flatMap((g) => g.items);
  const heroesBase = [...todasSeries].sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 12);

  const idsHero = heroesBase.map((h) => h.id);
  const { data: classificacoes } = idsHero.length
    ? await supabasePublic.from('series').select('id_n, classificacao').in('id_n', idsHero)
    : { data: [] as { id_n: number; classificacao: string | null }[] };

  const mapaClassificacao = new Map(
    (classificacoes || []).map((c) => [c.id_n, c.classificacao] as const)
  );
  const heroes = await enrichHeroes(heroesBase, mapaClassificacao);

  return (
    <div className="pagina-com-hero">
      {heroes.length > 0 && (
        <div className="md:sticky md:top-0 z-[110] md:h-[var(--hero-h)]" data-hero-fixo>
          <HeroBanner heroes={heroes} />
        </div>
      )}
      <div className="pt-4">
        {gruposComItens.map(({ genero, items, fim, total }) => (
          <CategoryCarousel
            key={genero}
            titulo={genero}
            itensIniciais={items}
            fimInicial={fim}
            categoria={genero}
            total={total}
            tipo="serie"
            basePath="series"
          />
        ))}
      </div>
    </div>
  );
}
