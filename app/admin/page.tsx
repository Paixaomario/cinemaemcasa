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
  const [resumo, setResumo] = useState<{ pedidos: number; telas: number | string; horas: number | null; filmes: number | null; series: number | null }>({ pedidos: 0, telas: '—', horas: null, filmes: null, series: null });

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
      // números dos botões (consultas leves; as que falharem ficam com "—")
      const [ped, filmes, series, telas, rel] = await Promise.all([
        supabaseBrowser.from('pedidos_titulo').select('id', { count: 'exact', head: true }).eq('status', 'pendente'),
        supabaseBrowser.from('cinema').select('id', { count: 'exact', head: true }).eq('type', 'movie'),
        supabaseBrowser.from('series').select('id_n', { count: 'exact', head: true }),
        supabaseBrowser.rpc('aparelhos_ativos', { minutos: 15 }),
        supabaseBrowser.rpc('relatorio_resumo', { dias: 7 })
      ]);
      setResumo({
        pedidos: ped.count || 0,
        filmes: filmes.count ?? null,
        series: series.count ?? null,
        telas: telas.error ? '—' : (telas.data || []).length,
        horas: rel.error || !rel.data?.[0] ? null : Number(rel.data[0].horas)
      });
    })();
  }, [router]);

  const atualizar = async (id: string, campo: 'is_admin' | 'is_child', valor: boolean) => {
    await supabaseBrowser.from('profiles').update({ [campo]: valor }).eq('id', id);
    setPerfis((prev) => prev.map((p) => (p.id === id ? { ...p, [campo]: valor } : p)));
  };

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

  return (
    <div className="px-4 md:px-8 pt-8 pb-28 max-w-[1800px]">
      <h1 className="text-[clamp(1.5rem,2.6vw,3.4rem)] font-heading font-bold mb-1">Painel de controle</h1>
      <p className="text-white/60 text-[clamp(0.85rem,1.1vw,1.4rem)] mb-5">Toque num botão para ver os detalhes ou configurar.</p>
      <div className="grid gap-[clamp(0.75rem,1.2vw,1.75rem)] grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        <BotaoTresD href="/admin/pedidos" icone="message-plus" legenda="Pedidos de títulos" valor={resumo.pedidos} sub={resumo.pedidos ? 'aguardando você' : 'nenhum pendente'} variante={resumo.pedidos ? 'ouro' : 'normal'} />
        <BotaoTresD href="/admin/erros" icone="alert-triangle" legenda="Erros do player" valor={alertaErros} sub={alertaErros ? 'títulos com vários erros (24 h)' : 'tudo certo nas últimas 24 h'} variante={alertaErros ? 'alerta' : 'normal'} />
        <BotaoTresD href="/admin/aovivo" icone="users" legenda="Assistindo agora" valor={resumo.telas} sub="telas ativas (15 min)" />
        <BotaoTresD href="/admin/relatorio" icone="report-analytics" legenda="Relatório da semana" valor={resumo.horas !== null ? `${resumo.horas} h` : '—'} sub="horas assistidas em 7 dias" />
        <BotaoTresD href="/admin/estatisticas" icone="chart-bar" legenda="Mais assistidos" sub="ranking de títulos" />
        <BotaoTresD href="/admin/editar" icone="edit" legenda="Editar título" sub="capa, sinopse, link, legenda, abertura" />
        <BotaoTresD href="/admin/catalogo" icone="heart-rate-monitor" legenda="Saúde do catálogo" valor={resumo.filmes !== null ? resumo.filmes : '—'} sub={`filmes · ${resumo.series ?? '—'} séries`} />
        <BotaoTresD href="/admin/recentes" icone="clock-search" legenda="Últimos cadastros" sub="confira o que entrou hoje e por que aparece (ou não) em Recém Chegados" />
        <BotaoTresD href="/admin/importar" icone="file-import" legenda="Importar em lote" sub="vários filmes de uma vez" />
        <BotaoTresD href="/admin/programacao" icone="calendar-time" legenda="Programar seções" sub="data e hora (Natal etc.)" />
        <BotaoTresD href="/admin/secoes" icone="layout-list" legenda="Seções da Home" sub="ordem e visibilidade" />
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
