import { COLS_CINEMA_LISTA } from '@/lib/colunas';
import { resumoIdiomas } from '@/lib/idiomas';
import { IdiomasDisponiveis } from '@/components/IdiomasDisponiveis';
import { listaParaPlayer } from '@/lib/faixas';
import { LequeCapas } from '@/components/LequeCapas';
import { tamanhoTMDB } from '@/lib/exibicao';
import { getLogoTitulo } from '@/lib/tmdbLogo';
import { SessaoCinema } from '@/components/SessaoCinema';
import { getFilmesIndisponiveis } from '@/lib/indisponiveis';
import { CorDaCapa } from '@/components/CorDaCapa';
import { CombinaComVoce } from '@/components/CombinaComVoce';
import { normalizarFaixas } from '@/lib/faixas';
export const revalidate = 300;

import { supabasePublic } from '@/lib/supabase/server';
import { getMetadadosDoTMDB } from '@/lib/tmdb';
import { limparTituloExibicao } from '@/lib/exibicao';
import { imagemGrande as qualidadeMaximaTMDB } from '@/lib/aparelhoServidor';
import { HorizontalRow } from '@/components/HorizontalRow';
import { BackButton } from '@/components/BackButton';
import { GuardaModoInfantil } from '@/components/GuardaModoInfantil';
import { FocarAssistir } from '@/components/FocarAssistir';
import { LinkAssistir } from '@/components/LinkAssistir';
import { AssistirJuntoButton } from '@/components/AssistirJuntoButton';
import { BotaoAvaliar } from '@/components/BotaoAvaliar';
import { BotaoCompartilhar } from '@/components/BotaoCompartilhar';
import { BotaoMinhaLista } from '@/components/BotaoMinhaLista';
import { ElencoRow } from '@/components/ElencoRow';
import { SinopseLerMais } from '@/components/SinopseLerMais';
import type { Cinema } from '@/lib/types';
import { getColecaoDoFilme } from '@/lib/colecaoFilme';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { PreAquecer } from '@/components/PreAquecer';

async function getFilme(id: string): Promise<Cinema | null> {
  const { data } = await supabasePublic.from('cinema').select('*').eq('id', id).maybeSingle();
  return data;
}

async function getRelacionados(ids: number[] | null): Promise<Cinema[]> {
  if (!ids || ids.length === 0) return [];
  const { data } = await supabasePublic.from('cinema').select(COLS_CINEMA_LISTA).in('id', ids);
  return data || [];
}

// Página de DETALHES — fundo com a imagem grande do filme, capa à
// esquerda (tamanho normal), todas as informações e botões à direita.
// Tudo que faltar no Supabase (imagem, sinopse, elenco, classificação,
// duração, gêneros, bandeira, idioma) é buscado no TMDB automaticamente
// pelo tmdb_id salvo — nunca substitui o que já existe no banco.
export default async function FilmeDetalhesPage({ params }: { params: { id: string } }) {
  const filme = await getFilme(params.id);
  if (!filme) notFound();

  const reforco = filme.tmdb_id ? await getMetadadosDoTMDB(filme.tmdb_id, 'movie') : null;

  const titulo = limparTituloExibicao(filme.titulo);
  const fundo = qualidadeMaximaTMDB(filme.backdrop || filme.banner) || reforco?.backdrop;
  const capa = qualidadeMaximaTMDB(filme.poster) || reforco?.poster;
  const descricao = filme.description || reforco?.descricao;
  const elenco = filme.elenco?.length ? filme.elenco : reforco?.elenco || [];
  const logoTitulo = await getLogoTitulo(filme.tmdb_id, 'movie').catch(() => null);
  const generos = filme.genre ? filme.genre.split(/[,/]/).map((g) => g.trim()) : reforco?.generos || [];
  const duracao = filme.duration || reforco?.duracao;
  const classificacao = reforco?.classificacao;
  const bandeira = reforco?.bandeira;
  const faixasAudio = normalizarFaixas(filme.audio_tracks).map((a) => a.lang);
  const idiomasAudio = (faixasAudio.length ? faixasAudio : reforco?.idiomasAudio || []).filter(Boolean);
  const idiomasLegenda = normalizarFaixas(filme.subtitles).map((s) => s.lang).filter(Boolean);

  // Título sem vídeo (tabela video_revisao): em vez do botão Assistir, mostra um aviso claro.
  const indisponivel = (await getFilmesIndisponiveis().catch(() => [] as number[])).includes(Number(filme.id));
  const generoLink = String(filme.category || filme.genre || '').split(/[,/]/).map((g) => g.trim()).find((g) => g && !/lan[cç]amento|adulto/i.test(g)) || '';

  const [relacionados, colecao] = await Promise.all([
    getRelacionados(filme.relacionados ?? null),
    getColecaoDoFilme(filme.tmdb_id, filme.id).catch(() => null)
  ]);

  return (
    <div className="relative min-h-screen bg-black">
      <PreAquecer url={(filme as any).url} />
      {/* Fundo: imagem só na primeira tela, escurecida e dissolvida no preto do sistema */}
      <div className="absolute inset-x-0 top-0 h-[100vh] overflow-hidden pointer-events-none" aria-hidden="true">
        {fundo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={fundo} alt="" className="w-full h-full object-cover opacity-45" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-black/20" />
        <CorDaCapa capa={capa} />
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/20 to-transparent" />
      </div>
      <BackButton />
      <GuardaModoInfantil category={filme.category} genre={filme.genre} />

      <div className="relative z-10 flex flex-col md:flex-row gap-6 md:gap-10 px-6 md:px-10 pt-20 pb-10 min-h-screen">
        {/* Capa — lado esquerdo, tamanho normal */}
        {capa && (
          <div className="shrink-0 w-[clamp(140px,17vw,380px)] mx-auto md:mx-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={capa} alt={titulo} className="w-full aspect-[2/3] object-cover rounded-lg shadow-2xl" />
          </div>
        )}

        {/* Informações — lado direito */}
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

          <p className="text-[clamp(1.05rem,1.5vw,1.9rem)] text-white/80">{filme.year}</p>
          {(() => {
            const r = resumoIdiomas(filme.subtitles, filme.audio_tracks);
            return <IdiomasDisponiveis audios={r.audios} legendas={r.legendas} alternativos={r.alternativos} />;
          })()}

          {generos.length > 0 && (
            <p className="text-[clamp(0.95rem,1.3vw,1.6rem)] text-white/70">{generos.join(' · ')}</p>
          )}
          <CombinaComVoce generos={generos} />
          {reforco?.diretor && (
            <p className="text-[clamp(0.95rem,1.3vw,1.6rem)] text-white/70">
              Direção: <span className="text-white/90">{reforco.diretor}</span>
            </p>
          )}

          <div className="flex items-center gap-2.5 flex-wrap text-[clamp(0.9rem,1.25vw,1.55rem)]">
            {classificacao && (
              <span className="border border-white/40 rounded px-2 py-0.5 text-white/90">
                {classificacao}
              </span>
            )}
            {filme.rating !== null && (
              <span className="text-gold font-medium">
                {Math.round((filme.rating || 0) * 10)}% de compatibilidade
              </span>
            )}
            {bandeira && <span>{bandeira}</span>}
            {duracao && <span className="text-white/70">{duracao}</span>}
          </div>

          {(idiomasAudio.length > 0 || idiomasLegenda.length > 0) && (
            <p className="text-[clamp(0.85rem,1.1vw,1.4rem)] text-white/60">
              {idiomasAudio.length > 0 && <>Áudio: {idiomasAudio.join(', ')}</>}
              {idiomasAudio.length > 0 && idiomasLegenda.length > 0 && ' · '}
              {idiomasLegenda.length > 0 && <>Legendas: {idiomasLegenda.join(', ')}</>}
            </p>
          )}

          {descricao && (
            <SinopseLerMais
              texto={descricao}
              className="text-[clamp(1.05rem,1.6vw,2rem)] text-white/90 leading-relaxed max-w-none"
            />
          )}

          {elenco.length > 0 && <ElencoRow elenco={elenco} />}

          {indisponivel ? (
            <>
              <div role="status" className="flex gap-3 items-start max-w-[40rem] mt-2 mb-3 rounded-2xl border border-gold/35 bg-gold/10 px-4 py-3">
                <span aria-hidden="true" className="text-[1.4rem] leading-none">⏳</span>
                <div>
                  <p className="text-gold font-semibold">Título temporariamente indisponível</p>
                  <p className="text-[0.9rem] text-white/80">
                    O arquivo deste filme saiu do ar e já está na fila para voltar. Enquanto isso, veja outros do mesmo gênero ou peça este de volta.
                  </p>
                </div>
              </div>
              <div className="flex gap-3 flex-wrap mt-2">
                {generoLink && (
                  <Link href={`/genero/${encodeURIComponent(generoLink)}`} className="focusable bg-accent text-white text-[clamp(1.05rem,1.5vw,1.9rem)] font-medium rounded-card px-[clamp(1.5rem,2.4vw,3.2rem)] py-[clamp(0.7rem,1vw,1.3rem)]">
                    Ver filmes de {generoLink}
                  </Link>
                )}
                <Link href="/pedidos" className="focusable border border-white/30 text-white text-[clamp(1.05rem,1.5vw,1.9rem)] font-medium rounded-card px-[clamp(1.5rem,2.4vw,3.2rem)] py-[clamp(0.7rem,1vw,1.3rem)]">
                  Pedir de volta
                </Link>
                <BotaoMinhaLista contentId={filme.id} contentType="movie" />
                <BotaoCompartilhar href={`/filmes/${filme.id}`} titulo={titulo} />
              </div>
            </>
          ) : (
            <>
          <FocarAssistir />
          <div className="flex gap-3 flex-wrap mt-2">
            <LinkAssistir
              href={`/filmes/${filme.id}/assistir`}
              className="focusable bg-accent text-white text-[clamp(1.05rem,1.5vw,1.9rem)] font-medium rounded-card px-[clamp(1.5rem,2.4vw,3.2rem)] py-[clamp(0.7rem,1vw,1.3rem)]"
            >
              <i className="ti ti-player-play mr-2" aria-hidden="true" />
              Assistir
            </LinkAssistir>
            <SessaoCinema href={`/filmes/${filme.id}/assistir`} />
            <BotaoMinhaLista contentId={filme.id} contentType="movie" />
            <BotaoAvaliar contentId={filme.id} contentType="movie" />
            <AssistirJuntoButton contentId={String(filme.id)} contentType="movie" titulo={titulo} />
            <BotaoCompartilhar href={`/filmes/${filme.id}`} titulo={titulo} />
          </div>
            </>
          )}
        </div>
      </div>

      {colecao && (
        <div className="relative z-10 bg-black pt-6 pb-4">
          <div className="px-6 md:px-10 flex items-center justify-between flex-wrap gap-3 mb-3">
            <div className="flex items-center gap-5">
              <LequeCapas capas={[filme, ...colecao.filmes].map((f) => String(f.poster || f.banner || '')).map((u) => tamanhoTMDB(u, 'w185') ?? u)} />
              <h2 className="text-[1.25rem] md:text-[2rem] lg:text-[2.5rem] font-heading font-bold">
                {colecao.nome}
              </h2>
            </div>
            {(() => {
              const fila = [filme, ...colecao.filmes].sort((a, b) => (a.year ?? 0) - (b.year ?? 0)).map((f) => f.id);
              const [primeiro, ...resto] = fila;
              return (
                <LinkAssistir
                  href={`/filmes/${primeiro}/assistir${resto.length ? `?fila=${resto.join(',')}` : ''}`}
                  className="focusable bg-white/10 border border-border text-white text-[clamp(1rem,1.3vw,1.6rem)] px-[clamp(1.2rem,1.8vw,2.4rem)] py-[clamp(0.6rem,0.9vw,1.2rem)] font-medium rounded-card"
                >
                  <i className="ti ti-playlist mr-2" aria-hidden="true" />
                  Assistir coleção em sequência
                </LinkAssistir>
              );
            })()}
          </div>
          <HorizontalRow
            items={colecao.filmes.map((r) => ({
              id: r.id,
              href: `/filmes/${r.id}`,
              poster: r.poster || r.banner,
              titulo: r.titulo,
              ano: r.year,
              rating: r.rating,
              trailer: r.trailer,
              tmdbId: r.tmdb_id,
              tipo: 'movie' as const
            }))}
          />
        </div>
      )}

      {relacionados.length > 0 && (
        <div className="relative z-10 bg-black pt-6 pb-10">
          <h2 className="px-6 md:px-10 text-[1.25rem] md:text-[2rem] lg:text-[2.5rem] font-heading font-bold mb-3">
            Títulos semelhantes
          </h2>
          <HorizontalRow
            items={relacionados.map((r) => ({
              id: r.id,
              href: `/filmes/${r.id}`,
              poster: r.poster || r.banner,
              titulo: r.titulo,
              ano: r.year,
              rating: r.rating,
              trailer: r.trailer,
              tmdbId: r.tmdb_id,
              tipo: 'movie' as const
            }))}
          />
        </div>
      )}
    </div>
  );
}
