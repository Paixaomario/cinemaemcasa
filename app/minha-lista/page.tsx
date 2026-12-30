import { perfilIdServidor } from '@/lib/perfilServidor';
import { supabaseServer, supabasePublic } from '@/lib/supabase/server';
import { BotaoCompartilharLista } from '@/components/BotaoCompartilharLista';
import { MinhaListaSecao } from '@/components/MinhaListaSecao';
import type { Cinema, Serie } from '@/lib/types';

// Agente de Minha Lista: SEM banner hero (removido a pedido) — só as
// capas salvas, cada uma com botão de excluir.
export default async function MinhaListaPage() {
  const { data: userData } = await supabaseServer.auth.getUser();
  const userId = userData.user?.id;

  if (!userId) {
    return (
      <div className="px-6 pt-10">
        <h1 className="text-xl font-medium mb-3">Minha lista</h1>
        <p className="text-sm text-textmuted">Entre na sua conta para ver sua lista.</p>
      </div>
    );
  }

  const perfilId = perfilIdServidor();
  let { data: favoritos } = await supabaseServer
    .from('lista_perfil')
    .select('*')
    .eq('user_id', userId)
    .eq('perfil_id', perfilId)
    .order('created_at', { ascending: false });

  // Primeira vez com listas por perfil: copia os favoritos antigos da conta para este perfil.
  if (!favoritos || favoritos.length === 0) {
    const { count } = await supabaseServer.from('lista_perfil').select('id', { count: 'exact', head: true }).eq('user_id', userId);
    if (!count) {
      const { data: antigos } = await supabaseServer.from('favorites').select('legacy_id,content_type').eq('user_id', userId).not('legacy_id', 'is', null);
      if (antigos && antigos.length) {
        const linhas = antigos.map((a: any) => ({ user_id: userId, perfil_id: perfilId, content_id: a.legacy_id, content_type: a.content_type || 'movie' }));
        await supabaseServer.from('lista_perfil').insert(linhas);
        favoritos = linhas as any;
      }
    }
  }

  const filmesIds = (favoritos || [])
    .filter((f: any) => f.content_type === 'movie' || !f.content_type)
    .map((f: any) => f.content_id)
    .filter((id): id is number => typeof id === 'number');

  const seriesIds = (favoritos || [])
    .filter((f: any) => f.content_type === 'series')
    .map((f: any) => f.content_id)
    .filter((id): id is number => typeof id === 'number');

  const [filmes, series] = await Promise.all([
    filmesIds.length
      ? supabasePublic.from('cinema').select('*').in('id', filmesIds).then((r) => r.data || [])
      : Promise.resolve([] as Cinema[]),
    seriesIds.length
      ? supabasePublic.from('series').select('*').in('id_n', seriesIds).then((r) => r.data || [])
      : Promise.resolve([] as Serie[])
  ]);

  // posição na lista (0 = adicionado mais recentemente): a consulta por ids não preserva a ordem
  const posicao = new Map<string, number>((favoritos || []).map((f: any, i: number) => [`${f.content_type === 'series' ? 'series' : 'movie'}:${f.content_id}`, i]));

  const itensFilme = filmes.map((f) => ({
    ordem: posicao.get(`movie:${f.id}`) ?? 9999,
    id: f.id,
    href: `/filmes/${f.id}`,
    titulo: f.titulo,
    poster: f.poster || f.banner,
    ano: f.year,
    rating: f.rating,
    trailer: f.trailer,
    contentType: 'movie' as const
  }));

  const itensSerie = series.map((s) => ({
    ordem: posicao.get(`series:${s.id_n}`) ?? 9999,
    id: s.id_n,
    href: `/series/${s.id_n}`,
    titulo: s.titulo || '',
    poster: s.poster || s.capa,
    ano: s.ano,
    rating: s.rating,
    trailer: s.trailer,
    contentType: 'series' as const
  }));

  const vazio = itensFilme.length === 0 && itensSerie.length === 0;

  return (
    <div className="px-3 pt-10 pb-10">
      <div className="flex flex-wrap items-center gap-4 mb-4 px-2">
        <h1 className="text-xl font-medium">Minha lista</h1>
        {!vazio && <BotaoCompartilharLista />}
      </div>

      {vazio && (
        <p className="text-sm text-textmuted px-2">
          Sua lista está vazia. Adicione filmes e séries pelo botão &ldquo;Minha lista&rdquo; nas páginas de detalhes.
        </p>
      )}

      <MinhaListaSecao titulo="Filmes" itensIniciais={itensFilme} />
      <MinhaListaSecao titulo="Séries" itensIniciais={itensSerie} />
    </div>
  );
}
