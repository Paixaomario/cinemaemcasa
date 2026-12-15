import { supabasePublic } from '@/lib/supabase/server';
import { CategoryCarousel } from '@/components/CategoryCarousel';
import { HeroBanner } from '@/components/HeroBanner';
import { enrichHeroes } from '@/lib/heroEnrichment';
import { amostrarCinema } from '@/lib/amostraAleatoria';
import { buscarFilmesPorCategoria, buscarSeriesPorGenero } from '@/lib/catalogoPorCategoria';
import { contarFilmesDaCategoria, contarSeriesDoGenero } from '@/lib/contagens';

export const revalidate = 300;

// Agente de Menu Infantil: atalho de acesso rápido — mostra só o que
// já está classificado como "Infantil" no banco, SEM remover essa
// categoria de nenhum outro lugar do sistema.
//  - Filmes e Séries SEPARADOS, cada um em ORDEM ALFABÉTICA (A–Z), para
//    as crianças acharem tudo organizado.
//  - Banner hero igual ao das outras páginas, mas SÓ com conteúdo
//    infantil (e nunca adulto).
export default async function InfantilPage() {
  const [filmes, series, totalFilmes, totalSeries, heroesBase] = await Promise.all([
    buscarFilmesPorCategoria('Infantil', 0, 24, 'titulo'),
    buscarSeriesPorGenero('Infantil', 0, 24, 'titulo'),
    contarFilmesDaCategoria('Infantil'),
    contarSeriesDoGenero('Infantil'),
    amostrarCinema(supabasePublic, {
      quantidade: 12,
      tipo: 'movie',
      categorias: ['Infantil'],
      semAdulto: true
    })
  ]);

  const heroes = await enrichHeroes(heroesBase);

  return (
    <div className="pagina-com-hero">
      {heroes.length > 0 && (
        <div className="md:sticky md:top-0 z-[110] md:h-[var(--hero-h)]" data-hero-fixo>
          <HeroBanner heroes={heroes} />
        </div>
      )}
      {filmes.items.length > 0 && (
        <CategoryCarousel
          titulo="Filmes infantis"
          itensIniciais={filmes.items}
          fimInicial={filmes.fim}
          categoria="Infantil"
          tipo="filme"
          basePath="filmes"
          ordem="titulo"
          total={totalFilmes}
        />
      )}
      {series.items.length > 0 && (
        <CategoryCarousel
          titulo="Séries infantis"
          itensIniciais={series.items}
          fimInicial={series.fim}
          categoria="Infantil"
          tipo="serie"
          basePath="series"
          ordem="titulo"
          total={totalSeries}
        />
      )}
      {filmes.items.length === 0 && series.items.length === 0 && (
        <p className="px-3 pt-8 text-sm text-textmuted">Nenhum conteúdo infantil cadastrado ainda.</p>
      )}
    </div>
  );
}
