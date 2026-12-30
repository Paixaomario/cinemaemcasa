import { ContinuarSerie } from '@/components/ContinuarSerie';
import { QuadradosEpisodios } from '@/components/QuadradosEpisodios';
import { resumoIdiomas } from '@/lib/idiomas';
import { IdiomasDisponiveis } from '@/components/IdiomasDisponiveis';
import { getLogoTitulo } from '@/lib/tmdbLogo';
import { CorDaCapa } from '@/components/CorDaCapa';
import { CombinaComVoce } from '@/components/CombinaComVoce';
export const revalidate = 300;

import { supabasePublic } from '@/lib/supabase/server';
import { getEpisodiosIndisponiveis } from '@/lib/indisponiveis';
import { BackButton } from '@/components/BackButton';
import { getMetadadosDoTMDB } from '@/lib/tmdb';
import { limparTituloExibicao } from '@/lib/exibicao';
import { imagemGrande as qualidadeMaximaTMDB } from '@/lib/aparelhoServidor';
import { GuardaModoInfantil } from '@/components/GuardaModoInfantil';
import { AssistirJuntoButton } from '@/components/AssistirJuntoButton';
import { BotaoAvaliar } from '@/components/BotaoAvaliar';
import { BotaoCompartilhar } from '@/components/BotaoCompartilhar';
import { BotaoMinhaLista } from '@/components/BotaoMinhaLista';
import { ElencoRow } from '@/components/ElencoRow';
import { SinopseLerMais } from '@/components/SinopseLerMais';
import { FocarAssistir } from '@/components/FocarAssistir';
import { TrailerFundo } from '@/components/TrailerFundo';
import { LinkAssistir } from '@/components/LinkAssistir';
import { MarcarVistos } from '@/components/MarcarVistos';
import { MarcadorAssistidos } from '@/components/MarcadorAssistidos';
import type { Serie, Temporada, Episodio } from '@/lib/types';
import { HorizontalRow } from '@/components/HorizontalRow';
import { notFound } from 'next/navigation';
import Link from 'next/link';

async function getSerie(id: string): Promise<Serie | null> {
  const { data } = await supabasePublic.from('series').select('*').eq('id_n', id).maybeSingle();
  return data;
}

async function getTemporadas(serieId: number): Promise<Temporada[]> {
  const { data } = await supabasePublic
    .from('temporadas')
    .select('*')
    .eq('serie_id', serieId)
    .order('numero_temporada', { ascending: true });
  return data || [];
}

async function getEpisodios(temporadaId: number): Promise<Episodio[]> {
  const { data } = await supabasePublic
    .from('episodios')
    .select('*')
    .eq('temporada_id', temporadaId)
    .order('numero_episodio', { ascending: true });
  return data || [];
}

// Página de DETALHES da série — mesmo padrão da de filme: fundo com a
// imagem grande, capa à esquerda, informações e botões à direita. Tudo
// que faltar no Supabase é buscado no TMDB pelo tmdb_id salvo.
export default async function SerieDetalhesPage({
  params,
  searchParams
}: {
  params: { id: string };
  searchParams: { temporada?: string };
}) {
  const serie = await getSerie(params.id);
  if (!serie) notFound();

  const temporadas = await getTemporadas(serie.id_n);
  const temporadaAtual =
    temporadas.find((t) => String(t.numero_temporada) === searchParams.temporada) ||
    temporadas[0];
  const episodios = temporadaAtual ? await getEpisodios(temporadaAtual.id_n) : [];
  // Episódios sem vídeo no momento aparecem como "Em breve" e voltam sozinhos quando o link novo estiver no ar.
  const emBreve = new Set<number>(await getEpisodiosIndisponiveis().catch(() => [] as number[]));
  const disponiveis = episodios.filter((e) => !emBreve.has(Number(e.id_n)));
  const tudoEmBreve = episodios.length > 0 && disponiveis.length === 0;

  // "Mais como este": outras séries com o primeiro gênero em comum
  const primeiroGenero = (serie.genero || '').split(/[,/]/)[0]?.trim();
  let parecidas: any[] = [];
  if (primeiroGenero) {
    const { data } = await supabasePublic
      .from('series')
      .select('id_n,titulo,poster,capa,ano,rating,trailer,tmdb_id')
      .ilike('genero', `%${primeiroGenero}%`)
      .neq('id_n', serie.id_n)
      .order('rating', { ascending: false, nullsFirst: false })
      .limit(16);
    parecidas = data || [];
  }

  const reforco = serie.tmdb_id ? await getMetadadosDoTMDB(serie.tmdb_id, 'series') : null;
  const logoTitulo = await getLogoTitulo(serie.tmdb_id, 'series').catch(() => null);

  const titulo = limparTituloExibicao(serie.titulo || '');
  const fundo = qualidadeMaximaTMDB(serie.banner) || reforco?.backdrop;
  const capa = qualidadeMaximaTMDB(serie.poster || serie.capa) || reforco?.poster;
  const descricao = serie.descricao || reforco?.descricao;
  const elenco = serie.elenco?.length ? serie.elenco : reforco?.elenco || [];
  const generos = serie.genero ? serie.genero.split(/[,/]/).map((g) => g.trim()) : reforco?.generos || [];
  const duracao = serie.tmdb_runtime || reforco?.duracao;
  const classificacao = serie.classificacao || reforco?.classificacao;
  const bandeira = reforco?.bandeira;

  return (
    <div className="relative min-h-screen bg-black">
      {/* Fundo: imagem só na primeira tela, escurecida e dissolvida no preto do sistema */}
      <div className="absolute inset-x-0 top-0 h-[100vh] overflow-hidden pointer-events-none" aria-hidden="true">
        {fundo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={fundo} alt="" className="w-full h-full object-cover opacity-45" />
        )}
        <TrailerFundo tmdbId={serie.tmdb_id} tipo="series" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-black/20" />
        <CorDaCapa capa={capa} />
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/20 to-transparent" />
      </div>
      <BackButton />
      <GuardaModoInfantil category={serie.genero} genre={serie.genero} />

      <div className="relative z-10 flex flex-col md:flex-row gap-6 md:gap-10 px-6 md:px-10 pt-20 pb-10 min-h-screen">
        {capa && (
          <div className="shrink-0 w-[clamp(140px,17vw,380px)] mx-auto md:mx-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={capa} alt={titulo} className="w-full aspect-[2/3] object-cover rounded-lg shadow-2xl" />
          </div>
        )}

        <div className="flex-1 flex flex-col justify-center gap-3 max-w-3xl min-[1600px]:max-w-[64rem]">
          {logoTitulo ? (
            <>
              <h1 className="sr-only">{titulo}</h1>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logoTitulo} alt={titulo} className="max-h-[clamp(5rem,14vw,11rem)] w-auto max-w-[min(100%,34rem)] object-contain object-left drop-shadow-[0_4px_18px_rgba(0,0,0,0.8)]" />
            </>
          ) : (
            <h1 className="font-titulo font-bold text-[clamp(2rem,4vw,5rem)] leading-[1.05]">
              {titulo}
            </h1>
          )}

          <p className="text-[clamp(1.05rem,1.5vw,1.9rem)] text-white/80">{serie.ano}</p>

          {generos.length > 0 && (
            <p className="text-[clamp(0.95rem,1.3vw,1.6rem)] text-white/70">{generos.join(' · ')}</p>
          )}
          <CombinaComVoce generos={generos} />
          {(() => { const r = resumoIdiomas(episodios[0]?.subtitles, episodios[0]?.audio_tracks); return <IdiomasDisponiveis audios={r.audios} legendas={r.legendas} alternativos={r.alternativos} />; })()}
          {reforco?.diretor && (
            <p className="text-[clamp(0.95rem,1.3vw,1.6rem)] text-white/70">
              Criação: <span className="text-white/90">{reforco.diretor}</span>
            </p>
          )}

          <div className="flex items-center gap-2.5 flex-wrap text-[clamp(0.9rem,1.25vw,1.55rem)]">
            {classificacao && (
              <span className="border border-white/40 rounded px-2 py-0.5 text-white/90">
                {classificacao}
              </span>
            )}
            {serie.rating !== null && (
              <span className="text-gold font-medium">
                {Math.round((serie.rating || 0) * 10)}% de compatibilidade
              </span>
            )}
            {bandeira && <span>{bandeira}</span>}
            <span className="text-white/70">{temporadas.length} temporadas</span>
            {duracao && <span className="text-white/70">{duracao}</span>}
          </div>

          {descricao && (
            <SinopseLerMais
              texto={descricao}
              className="text-[clamp(1.05rem,1.6vw,2rem)] text-white/90 leading-relaxed max-w-none"
            />
          )}

          {elenco.length > 0 && <ElencoRow elenco={elenco} />}

          <div className="flex gap-3 flex-wrap mt-2">
            <FocarAssistir />
            {tudoEmBreve ? (
              <div role="status" className="flex gap-3 items-start max-w-[40rem] rounded-2xl border border-gold/35 bg-gold/10 px-4 py-3">
                <span aria-hidden="true" className="text-[1.4rem] leading-none">⏳</span>
                <div>
                  <p className="text-gold font-semibold tracking-wide">EM BREVE</p>
                  <p className="text-[0.9rem] text-white/80">Os episódios desta temporada voltam sozinhos assim que o vídeo estiver disponível. Não precisa fazer nada.</p>
                </div>
              </div>
            ) : (
            <ContinuarSerie
              serieId={serie.id_n}
              temporadas={temporadas.map((t) => ({ id_n: t.id_n, numero_temporada: t.numero_temporada }))}
              primeiroEp={disponiveis[0]?.id_n ?? null}
              segundoEp={disponiveis[1]?.id_n ?? null}
            />
            )}
            <BotaoMinhaLista contentId={serie.id_n} contentType="series" />
            <BotaoCompartilhar href={`/series/${serie.id_n}`} titulo={titulo} />
            <BotaoAvaliar contentId={serie.id_n} contentType="series" />
            {disponiveis[0] && (
              <AssistirJuntoButton contentId={String(disponiveis[0].id_n)} contentType="series" titulo={titulo} />
            )}
          </div>
        </div>
      </div>

      <div className="relative z-10 bg-black pt-6 px-6 md:px-10 flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-[1.25rem] md:text-[2rem] lg:text-[2.5rem] font-heading font-bold">Episódios</h2>
        <div className="flex gap-2 flex-wrap">
          {disponiveis.length > 1 && (
            <LinkAssistir
              href={`/series/${serie.id_n}/assistir/${disponiveis[0].id_n}?proximo=${disponiveis[1].id_n}`}
              className="focusable text-[clamp(0.95rem,1.2vw,1.5rem)] rounded-card px-4 py-2 bg-white/10 border border-border text-white font-medium"
            >
              <i className="ti ti-playlist mr-2" aria-hidden="true" />
              Assistir em sequência
            </LinkAssistir>
          )}
          {temporadas.map((t) => (
            <Link
              key={t.id_n}
              href={`/series/${serie.id_n}?temporada=${t.numero_temporada}`}
              className={`focusable text-[clamp(0.95rem,1.2vw,1.5rem)] rounded px-4 py-2 ${
                t.id_n === temporadaAtual?.id_n ? 'bg-accent text-white' : 'bg-card text-textmuted'
              }`}
            >
              Temporada {t.numero_temporada}
            </Link>
          ))}
        </div>
      </div>

      <QuadradosEpisodios episodios={episodios.map((e) => ({ id_n: e.id_n, numero_episodio: e.numero_episodio ?? 0 }))} />
      <MarcarVistos ids={disponiveis.map((e) => e.id_n)} />
      <div className="relative z-10 bg-black px-6 md:px-10 pt-5 pb-10 grid grid-cols-1 min-[1280px]:grid-cols-3 gap-4">
        <MarcadorAssistidos ids={episodios.map((e) => e.id_n)} />
        {episodios.map((ep, idx) => {
          const next = episodios.slice(idx + 1).find((e) => !emBreve.has(Number(e.id_n)));
          const capaEp = qualidadeMaximaTMDB(ep.imagem_342 || ep.imagem_500 || ep.capa || ep.banner);
          const aindaNao = emBreve.has(Number(ep.id_n));
          const Envoltorio: any = aindaNao ? 'div' : LinkAssistir;
          const propsEnv = aindaNao
            ? { 'aria-disabled': true, tabIndex: 0, className: 'focusable flex gap-4 items-center min-[1280px]:flex-col min-[1280px]:items-stretch bg-panel rounded-card p-3 shadow-card opacity-60' }
            : { href: `/series/${serie.id_n}/assistir/${ep.id_n}${next ? `?proximo=${next.id_n}` : ''}`, className: 'focusable flex gap-4 items-center min-[1280px]:flex-col min-[1280px]:items-stretch bg-panel rounded-card p-3 shadow-card' };
          return (
            <Envoltorio
              key={ep.id_n}
              data-episodio={ep.id_n}
              {...propsEnv}
            >
              <div className="w-[clamp(140px,16vw,340px)] min-[1280px]:w-full aspect-video rounded bg-card shrink-0 overflow-hidden">
                {capaEp && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={capaEp} alt={ep.titulo || ''} className="w-full h-full object-cover" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[clamp(1rem,1.4vw,1.8rem)] font-medium mb-1">
                  {ep.numero_episodio}. {ep.titulo}
                </p>
                <p className="text-[clamp(0.9rem,1.15vw,1.5rem)] text-textmuted leading-snug line-clamp-3 mb-1">
                  {ep.descricao}
                </p>
                <p className="text-[clamp(0.85rem,1vw,1.3rem)] text-gold flex items-center gap-2">
                  {aindaNao ? <span className="text-[0.75rem] font-semibold tracking-[0.12em] border border-gold/50 rounded px-2 py-0.5">EM BREVE</span> : ep.duracao}
                  <span className="selo-assistido hidden items-center gap-1 text-white/70">
                    <i className="ti ti-check" aria-hidden="true" /> Assistido
                  </span>
                </p>
              </div>
            </Envoltorio>
          );
        })}
      </div>

      {parecidas.length > 0 && (
        <div className="relative z-10 bg-black pb-10">
          <h2 className="px-6 md:px-10 text-[1.25rem] md:text-[2rem] lg:text-[2.5rem] font-heading font-bold mb-3">
            Mais como este
          </h2>
          <HorizontalRow
            items={parecidas.map((r) => ({
              id: r.id_n,
              href: `/series/${r.id_n}`,
              poster: r.poster || r.capa,
              titulo: r.titulo,
              ano: r.ano,
              rating: r.rating,
              trailer: r.trailer,
              tmdbId: r.tmdb_id,
              tipo: 'series' as const
            }))}
          />
        </div>
      )}
    </div>
  );
}
