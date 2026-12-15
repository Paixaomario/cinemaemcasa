import { unstable_cache } from 'next/cache';
import { supabasePublic } from '@/lib/supabase/server';
import { CategoryCarousel } from '@/components/CategoryCarousel';
import { HeroBanner } from '@/components/HeroBanner';
import { enrichHeroes } from '@/lib/heroEnrichment';
import { buscarFilmesPorCategoria } from '@/lib/catalogoPorCategoria';
import { construirListaCategorias } from '@/lib/categorias';
import { amostrarCinema } from '@/lib/amostraAleatoria';
import { contarFilmesDaCategoria } from '@/lib/contagens';

// ISR: a página fica em cache por 5 minutos em vez de bater no banco a
// cada visita — essencial com um catálogo grande. (O banner hero busca
// títulos aleatórios novos pelo navegador, então continua variando.)
export const revalidate = 300;

// Lê TODOS os valores distintos do campo `category` dos filmes, em
// páginas de 1000 (limite padrão do Supabase) — é assim que uma
// categoria nova criada ao salvar um filme (ex: "Marvel") aparece
// sozinha na página.
const TAMANHO = 1000;

async function lerCategoriasDoBanco(): Promise<string[]> {
  const { count } = await supabasePublic
    .from('cinema')
    .select('id', { count: 'exact', head: true })
    .eq('type', 'movie')
    .not('category', 'is', null);
  const paginas = Math.ceil((count ?? 0) / TAMANHO);
  const unicos = new Set<string>();
  // páginas em paralelo (antes: uma depois da outra, lento em catálogo grande)
  for (let ini = 0; ini < paginas; ini += 10) {
    const lote = await Promise.all(
      Array.from({ length: Math.min(10, paginas - ini) }, (_, k) =>
        supabasePublic
          .from('cinema')
          .select('category')
          .eq('type', 'movie')
          .not('category', 'is', null)
          .order('id', { ascending: true })
          .range((ini + k) * TAMANHO, (ini + k) * TAMANHO + TAMANHO - 1)
      )
    );
    lote.forEach(({ data }) => (data || []).forEach((d) => unicos.add(d.category as string)));
  }
  return Array.from(unicos);
}

// Lista de categorias em cache por 10 min (categoria nova aparece em até 10 min).
const getCategoriasDoBanco = unstable_cache(lerCategoriasDoBanco, ['categorias-filmes'], {
  revalidate: 600
});

// Agente da página Filmes: ordem = categorias base (ordem do usuário) →
// categorias novas em ordem alfabética → "Adulto" sempre por último.
// Cada categoria mostra o primeiro lote já do servidor; o resto vem
// sob demanda (ver /api/categoria), sem limite de itens.
export default async function FilmesPage() {
  const categorias = construirListaCategorias(await getCategoriasDoBanco());

  const [heroesBase, secoes] = await Promise.all([
    amostrarCinema(supabasePublic, { quantidade: 12, tipo: 'movie' }),
    Promise.all(
      categorias.map(async (categoria) => {
        const [lote, total] = await Promise.all([
          buscarFilmesPorCategoria(categoria, 0),
          contarFilmesDaCategoria(categoria)
        ]);
        return { categoria, total, ...lote };
      })
    )
  ]);

  const heroes = await enrichHeroes(heroesBase);
  const secoesComItens = secoes.filter((s) => s.items.length > 0);

  return (
    <div className="pagina-com-hero">
      {heroes.length > 0 && (
        <div className="md:sticky md:top-0 z-[110] md:h-[var(--hero-h)]" data-hero-fixo>
          <HeroBanner heroes={heroes} />
        </div>
      )}
      {secoesComItens.map(({ categoria, items, fim, total }) => (
        <CategoryCarousel
          key={categoria}
          titulo={categoria}
          itensIniciais={items}
          fimInicial={fim}
          categoria={categoria}
          total={total}
          tipo="filme"
          basePath="filmes"
        />
      ))}
    </div>
  );
}
