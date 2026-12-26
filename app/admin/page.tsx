'use client';

import { useEffect, useState } from 'react';
import { AreaRestrita } from '@/components/AreaRestrita';
import { useRouter } from 'next/navigation';
import { BotaoTresD } from '@/components/BotaoTresD';
import { supabaseBrowser } from '@/lib/supabase/client';
import type { Profile } from '@/lib/types';

// Agente de administração: tela restrita (só quem tem profiles.is_admin
// = true) para gerenciar quem tem acesso, sem precisar mexer direto no
// Supabase Studio.
export default function AdminPage() {
  const [perfis, setPerfis] = useState<Profile[]>([]);
  const [autorizado, setAutorizado] = useState<boolean | null>(null);
  const router = useRouter();
  const [alertaErros, setAlertaErros] = useState(0);
  const [mostrarUsuarios, setMostrarUsuarios] = useState(false);
  const [resumo, setResumo] = useState<any>({ pedidos: 0, telas: '—', horas: null, filmes: null, series: null });

  useEffect(() => {
    (async () => {
      const { data: userData } = await supabaseBrowser.auth.getUser();
      if (!userData.user) {
        router.push('/login');
        return;
      }
      const { data: perfil } = await supabaseBrowser
        .from('profiles')
        .select('*')
        .eq('id', userData.user.id)
        .maybeSingle();

      if (!perfil?.is_admin) {
        setAutorizado(false);
        return;
      }
      setAutorizado(true);
      const { data } = await supabaseBrowser.from('profiles').select('*');
      setPerfis(data || []);
      const { data: er } = await supabaseBrowser.from('erros_player').select('content_id').gte('criado_em', new Date(Date.now() - 86400000).toISOString()).limit(300);
      const c = new Map<string, number>();
      (er || []).forEach((x: any) => c.set(x.content_id, (c.get(x.content_id) || 0) + 1));
      setAlertaErros(Array.from(c.values()).filter((n) => n >= 3).length);
      const erosHoje = (er || []).length;
      // números dos botões (consultas leves; as que falharem ficam com "—")
      const cont = (t: string, col: string, f?: (q: any) => any) => {
        const q = supabaseBrowser.from(t).select(col, { count: 'exact', head: true });
        return f ? f(q) : q;
      };
      const [ped, pedOk, pedTot, filmes, series, eps, telas, rel, er7, ultF, ultS] = await Promise.all([
        cont('pedidos_titulo', 'id', (q) => q.eq('status', 'pendente')),
        cont('pedidos_titulo', 'id', (q) => q.eq('status', 'atendido')),
        cont('pedidos_titulo', 'id'),
        cont('cinema', 'id', (q) => q.eq('type', 'movie')),
        cont('series', 'id_n'),
        cont('episodios', 'id_n'),
        supabaseBrowser.rpc('aparelhos_ativos', { minutos: 15 }),
        supabaseBrowser.rpc('relatorio_resumo', { dias: 7 }),
        cont('erros_player', 'id', (q) => q.gte('criado_em', new Date(Date.now() - 7 * 86400000).toISOString())),
        supabaseBrowser.from('cinema').select('titulo,created_at').eq('type', 'movie').order('created_at', { ascending: false }).limit(1),
        supabaseBrowser.from('series').select('titulo').order('id_n', { ascending: false }).limit(1)
      ]);
      const r0: any = rel.error ? null : rel.data?.[0];
      const contas = new Set((telas.error ? [] : (telas.data || [])).map((x: any) => x.email)).size;
      setResumo({
        pedidos: ped.count || 0, atendidos: pedOk.count ?? null, totalPedidos: pedTot.count ?? null,
        filmes: filmes.count ?? null, series: series.count ?? null, episodios: eps.count ?? null,
        telas: telas.error ? '—' : (telas.data || []).length, contas: telas.error ? null : contas,
        horas: r0 ? Number(r0.horas) : null, pessoas: r0 ? Number(r0.pessoas) : null, itens: r0 ? Number(r0.itens) : null,
        erros7: er7.count ?? null, errosDia: erosHoje,
        ultFilme: (ultF.data as any)?.[0]?.titulo ?? null, ultSerie: (ultS.data as any)?.[0]?.titulo ?? null
      });
    })();
  }, [router]);

  const atualizar = async (id: string, campo: 'is_admin' | 'is_child', valor: boolean) => {
    await supabaseBrowser.from('profiles').update({ [campo]: valor }).eq('id', id);
    setPerfis((prev) => prev.map((p) => (p.id === id ? { ...p, [campo]: valor } : p)));
  };

  const [usoAlto, setUsoAlto] = useState<number | null>(null);
  useEffect(() => {
    if (!autorizado) return;
    supabaseBrowser.rpc('painel_uso').then(({ data }) => { const mb = Number(data?.[0]?.banco_mb); if (mb > 400) setUsoAlto(mb); });
  }, [autorizado]);

  if (autorizado === null) return null;

  if (!autorizado) {
    return (
      <AreaRestrita />
    );
  }

  const testarAviso = async () => {
    const r = await fetch('/api/avisos?teste=1');
    const j = await r.json().catch(() => ({}));
    alert(r.ok ? `Aparelhos cadastrados: ${j.aparelhos ?? 0}\nEnviados: ${j.enviados ?? 0}\n${j.falhas?.length ? 'Falhas: ' + j.falhas.join(', ') + '\n' : ''}${j.erroBanco ? 'Erro: ' + j.erroBanco : ''}${j.ignorado ? 'Chaves de aviso não configuradas na Vercel.' : ''}` : (j.erro || 'Falhou'));
  };

  const baixarBackup = async () => {
    if (!confirm('Baixar uma cópia (JSON) do catálogo: filmes, séries, temporadas e episódios?')) return;
    const { supabaseBrowser } = await import('@/lib/supabase/client');
    const saida: Record<string, unknown[]> = {};
    for (const tabela of ['cinema', 'series', 'temporadas', 'episodios']) {
      const todos: unknown[] = [];
      for (let de = 0; de < 50000; de += 1000) {
        const { data, error } = await supabaseBrowser.from(tabela).select('*').range(de, de + 999);
        if (error || !data) break;
        todos.push(...data);
        if (data.length < 1000) break;
      }
      saida[tabela] = todos;
    }
    const blob = new Blob([JSON.stringify({ gerado_em: new Date().toISOString(), ...saida })], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `backup-catalogo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const avisarSemana = async () => {
    if (!confirm('Enviar agora o resumo das novidades dos últimos 7 dias para todos os aparelhos?')) return;
    const r = await fetch('/api/avisos?modo=semana&teste=1');
    const j = await r.json().catch(() => ({}));
    alert(r.ok ? `Aparelhos: ${j.aparelhos ?? 0}\nEnviados: ${j.enviados ?? 0}` : (j.erro || 'Falhou'));
  };

  return (
    <div className="px-4 md:px-8 pt-8 pb-28 max-w-[1800px]">
      <h1 className="text-[clamp(1.5rem,2.6vw,3.4rem)] font-heading font-bold mb-1">Painel de controle</h1>
      {usoAlto && <p className="bg-red-500/20 border border-red-500/50 text-red-200 rounded p-3 mb-4 text-sm">Atenção: o banco já usa {usoAlto} MB dos 500 MB do plano grátis do Supabase. Veja “Uso dos planos grátis”.</p>}
      <p className="text-white/60 text-[clamp(0.85rem,1.1vw,1.4rem)] mb-5">Toque num botão para ver os detalhes ou configurar.</p>
      <div className="grid gap-[clamp(0.75rem,1.2vw,1.75rem)] grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        <BotaoTresD href="/admin/pedidos" icone="message-plus" legenda="Pedidos de títulos" valor={resumo.pedidos} sub={resumo.pedidos ? 'aguardando você' : 'nenhum pendente'} linhas={[['Atendidos', resumo.atendidos], ['Total', resumo.totalPedidos]]} variante={resumo.pedidos ? 'ouro' : 'normal'} />
        <BotaoTresD href="/admin/erros" icone="alert-triangle" legenda="Erros do player" valor={alertaErros} sub={alertaErros ? 'títulos com vários erros (24 h)' : 'tudo certo nas últimas 24 h'} linhas={[['Erros em 24 h', resumo.errosDia], ['Erros em 7 dias', resumo.erros7]]} variante={alertaErros ? 'alerta' : 'normal'} />
        <BotaoTresD href="/admin/aovivo" icone="users" legenda="Assistindo agora" valor={resumo.telas} sub="telas ativas (15 min)" linhas={[['Contas', resumo.contas], ['Telas', resumo.telas]]} />
        <BotaoTresD href="/admin/relatorio" icone="report-analytics" legenda="Relatório da semana" valor={resumo.horas !== null ? `${resumo.horas} h` : '—'} sub="horas assistidas em 7 dias" linhas={[['Pessoas ativas', resumo.pessoas], ['Vistos', resumo.itens]]} />
        <BotaoTresD href="/admin/estatisticas" icone="chart-bar" legenda="Mais assistidos" sub="ranking de títulos" />
        <BotaoTresD href="/admin/editar" icone="edit" legenda="Editar título" sub="capa, sinopse, link, legenda, abertura" />
        <BotaoTresD href="/admin/catalogo" icone="heart-rate-monitor" legenda="Saúde do catálogo" valor={resumo.filmes !== null ? resumo.filmes : '—'} sub="filmes cadastrados" linhas={[['Séries', resumo.series], ['Episódios', resumo.episodios]]} />
        <BotaoTresD href="/admin/recentes" icone="clock-search" legenda="Últimos cadastros" sub="o que entrou hoje e se aparece em Recém Chegados" linhas={[['Último filme', (resumo.ultFilme || '—').slice(0, 18)], ['Última série', (resumo.ultSerie || '—').slice(0, 18)]]} />
        <BotaoTresD href="/admin/saude" icone="heartbeat" legenda="Painel de saúde" sub="links, erros, avisos e velocidade" />
        <BotaoTresD href="/admin/aparelhos" icone="device-mobile-exclamation" legenda="Erros nos aparelhos" sub="telas que travaram em celular, TV e PC" />
        <BotaoTresD href="/admin/convites" icone="user-plus" legenda="Convites" sub="quem trouxe gente nova" />
        <BotaoTresD href="/admin/links" icone="link-off" legenda="Links fora do ar" sub="trocar o link na hora" />
        <BotaoTresD href="/admin/uso" icone="gauge" legenda="Uso dos planos grátis" sub="espaço do banco e contas" />
        <BotaoTresD href="/admin/duplicados" icone="copy" legenda="Títulos duplicados" sub="mesmo nome e ano" />
        <BotaoTresD href="/admin/importar-serie" icone="movie" legenda="Cadastrar série por links" sub="episódios automáticos" />
        <BotaoTresD href="/admin/importar" icone="file-import" legenda="Importar em lote" sub="vários filmes de uma vez" />
        <BotaoTresD href="/admin/programacao" icone="calendar-time" legenda="Programar seções" sub="data e hora (Natal etc.)" />
        <BotaoTresD href="/admin/secoes" icone="layout-list" legenda="Seções da Home" sub="ordem e visibilidade" />
        <BotaoTresD onClick={baixarBackup} icone="database-export" legenda="Backup do catálogo" sub="baixa uma cópia em um clique" />
        <BotaoTresD onClick={avisarSemana} icone="bell-plus" legenda="Avisar resumo da semana" sub="novidades dos últimos 7 dias, agora" />
        <BotaoTresD onClick={testarAviso} icone="bell-ringing" legenda="Aviso de teste" sub="envia o último título aos aparelhos" />
        <BotaoTresD onClick={() => setMostrarUsuarios((v) => !v)} icone="user-shield" legenda="Usuários autorizados" valor={perfis.length} sub={mostrarUsuarios ? 'toque para esconder' : 'toque para ver e editar'} variante={mostrarUsuarios ? 'ouro' : 'normal'} />
      </div>

      {mostrarUsuarios && (
        <div className="flex flex-col gap-2 mt-6">
          {perfis.map((p) => (
            <div key={p.id} className="flex items-center justify-between bg-panel rounded-card px-4 py-3 text-[clamp(0.9rem,1.2vw,1.6rem)]">
              <div>
                <p>{p.username || p.full_name || 'Usuário'}</p>
                <p className="text-[0.75em] text-textmuted">Classificação máxima: {p.content_rating_limit}</p>
              </div>
              <div className="flex gap-4 text-[0.85em]">
                <label className="flex items-center gap-1.5 text-textmuted">
                  <input type="checkbox" checked={p.is_admin} onChange={(e) => atualizar(p.id, 'is_admin', e.target.checked)} />
                  Admin
                </label>
                <label className="flex items-center gap-1.5 text-textmuted">
                  <input type="checkbox" checked={p.is_child} onChange={(e) => atualizar(p.id, 'is_child', e.target.checked)} />
                  Modo infantil
                </label>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
