'use client';

import { useEffect, useState } from 'react';
import { VoltarAdmin } from '@/components/BotaoTresD';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';

type Top = { content_id: string; content_type: string; pessoas: number; titulo: string };
type Problema = { titulo: string; vezes: number; tipos: string };

// Relatório da semana: resumo, mais assistidos e títulos que travam (erros do player).
export default function RelatorioPage() {
  const [dias, setDias] = useState(7);
  const [resumo, setResumo] = useState<{ pessoas: number; itens: number; horas: number } | null>(null);
  const [top, setTop] = useState<Top[]>([]);
  const [problemas, setProblemas] = useState<Problema[]>([]);
  const [perfis, setPerfis] = useState<{ perfil: string; horas: number; itens: number }[]>([]);
  const [quebrados, setQuebrados] = useState<{ chave: string; titulo: string; status: number; checado_em: string }[]>([]);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    (async () => {
      setCarregando(true);
      setErro('');
      const [r, t] = await Promise.all([
        supabaseBrowser.rpc('relatorio_resumo', { dias }),
        supabaseBrowser.rpc('estatisticas_assistidos', { dias })
      ]);
      if (r.error) setErro('Rode supabase/MELHORIAS-4.sql e confirme que você é admin. ' + r.error.message);
      else if (r.data?.[0]) setResumo({ pessoas: Number(r.data[0].pessoas), itens: Number(r.data[0].itens), horas: Number(r.data[0].horas) });

      const lista = ((t.data || []) as any[]).slice(0, 10);
      const ehEp = (x: any) => x.content_type === 'series' || x.content_type === 'episode' || Number(x.content_id) < 0;
      const filmes = lista.filter((l) => !ehEp(l)).map((l) => Number(l.content_id)).filter(Boolean);
      const eps = lista.filter(ehEp).map((l) => Math.abs(Number(l.content_id))).filter(Boolean);
      const nomes: Record<string, string> = {};
      if (filmes.length) {
        const { data } = await supabaseBrowser.from('cinema').select('id,titulo').in('id', filmes);
        (data || []).forEach((x: any) => (nomes[`m${x.id}`] = x.titulo));
      }
      if (eps.length) {
        const { data } = await supabaseBrowser.from('episodios').select('id_n,titulo').in('id_n', eps);
        (data || []).forEach((x: any) => (nomes[`e${x.id_n}`] = `Episódio: ${x.titulo}`));
      }
      setTop(lista.map((l) => ({ ...l, titulo: nomes[`${ehEp(l) ? 'e' : 'm'}${ehEp(l) ? Math.abs(Number(l.content_id)) : l.content_id}`] || l.content_id })));

      const pp = await supabaseBrowser.rpc('relatorio_por_perfil', { dias });
      setPerfis(((pp.data || []) as any[]).map((x) => ({ perfil: x.perfil, horas: Number(x.horas), itens: Number(x.itens) })));
      const sl = await supabaseBrowser.from('saude_links').select('chave,titulo,status,checado_em').eq('ok', false).order('checado_em', { ascending: false }).limit(50);
      setQuebrados((sl.data || []) as any);

      // títulos que travam
      const desde = new Date(Date.now() - dias * 86400000).toISOString();
      const { data: erros } = await supabaseBrowser.from('erros_player').select('content_id,tipo').gte('criado_em', desde).limit(500);
      const grupos = new Map<string, { vezes: number; tipos: Set<string> }>();
      (erros || []).forEach((e: any) => {
        const g = grupos.get(e.content_id || '?') || { vezes: 0, tipos: new Set<string>() };
        g.vezes++; g.tipos.add(e.tipo); grupos.set(e.content_id || '?', g);
      });
      const maiores = Array.from(grupos.entries()).sort((a, b) => b[1].vezes - a[1].vezes).slice(0, 10);
      const fIds = maiores.filter(([id]) => Number(id) > 0).map(([id]) => Number(id));
      const eIds = maiores.filter(([id]) => Number(id) < 0).map(([id]) => Math.abs(Number(id)));
      const n2: Record<string, string> = {};
      if (fIds.length) {
        const { data } = await supabaseBrowser.from('cinema').select('id,titulo').in('id', fIds);
        (data || []).forEach((x: any) => (n2[String(x.id)] = x.titulo));
      }
      if (eIds.length) {
        const { data } = await supabaseBrowser.from('episodios').select('id_n,titulo').in('id_n', eIds);
        (data || []).forEach((x: any) => (n2[String(-x.id_n)] = `Episódio: ${x.titulo}`));
      }
      setProblemas(maiores.map(([id, g]) => ({ titulo: n2[id] || id, vezes: g.vezes, tipos: Array.from(g.tipos).join(', ') })));
      setCarregando(false);
    })();
  }, [dias]);

  return (
    <div className="px-6 md:px-10 pt-10 pb-10 max-w-[900px]">
      <VoltarAdmin />
      <h1 className="text-2xl font-medium my-3">Relatório</h1>
      <div className="flex gap-2 mb-5">
        {[7, 30].map((d) => (
          <button key={d} onClick={() => setDias(d)} className={`focusable rounded px-4 py-2 text-sm ${dias === d ? 'bg-accent text-white' : 'bg-card text-textmuted'}`}>{d} dias</button>
        ))}
      </div>
      {erro && <p className="text-red-400 text-sm mb-3">{erro}</p>}
      {carregando ? <p className="text-textmuted">Carregando…</p> : (
        <>
          <div className="grid grid-cols-3 gap-3 mb-6">
            {[['Pessoas ativas', resumo?.pessoas ?? '—'], ['Títulos/episódios vistos', resumo?.itens ?? '—'], ['Horas assistidas', resumo?.horas ?? '—']].map(([r, v]) => (
              <div key={String(r)} className="bg-panel rounded p-4"><p className="text-2xl font-bold text-gold">{v}</p><p className="text-xs text-white/60">{r}</p></div>
            ))}
          </div>
          <h2 className="text-lg font-medium mb-2">Mais assistidos</h2>
          {top.length === 0 ? <p className="text-white/60 text-sm mb-6">Sem dados no período.</p> : (
            <ol className="flex flex-col gap-2 mb-6">
              {top.map((l, i) => (
                <li key={l.content_type + l.content_id} className="bg-panel rounded p-3 flex justify-between gap-4 text-sm"><span>{i + 1}. {l.titulo}</span><span className="text-white/60">{l.pessoas} pessoa(s)</span></li>
              ))}
            </ol>
          )}
          <h2 className="text-lg font-medium mb-2">Horas por perfil</h2>
          {perfis.length === 0 ? <p className="text-white/60 text-sm mb-6">Sem dados (rode supabase/MELHORIAS-6.sql).</p> : (
            <ul className="flex flex-col gap-2 mb-6">
              {perfis.map((p) => (
                <li key={p.perfil} className="bg-panel rounded p-3 flex justify-between gap-4 text-sm"><span>{p.perfil}</span><span className="text-white/60">{p.horas} h · {p.itens} vistos</span></li>
              ))}
            </ul>
          )}
          <h2 className="text-lg font-medium mb-2">Links fora do ar (verificação semanal)</h2>
          {quebrados.length === 0 ? <p className="text-white/60 text-sm mb-6">Nenhum link quebrado registrado.</p> : (
            <ul className="flex flex-col gap-2 mb-6">
              {quebrados.map((q) => (
                <li key={q.chave} className="bg-panel rounded p-3 flex justify-between gap-4 text-sm"><span>{q.titulo}</span><span className="text-white/60">erro {q.status || 'sem resposta'}</span></li>
              ))}
            </ul>
          )}
          <h2 className="text-lg font-medium mb-2">Títulos que travam</h2>
          {problemas.length === 0 ? <p className="text-white/60 text-sm">Nenhum erro registrado no período.</p> : (
            <ul className="flex flex-col gap-2">
              {problemas.map((p) => (
                <li key={p.titulo} className="bg-panel rounded p-3 flex justify-between gap-4 text-sm"><span>{p.titulo}</span><span className="text-white/60">{p.vezes}× · {p.tipos}</span></li>
              ))}
            </ul>
          )}
          <p className="text-white/40 text-xs mt-6">Horas = tempo salvo no progresso (estimativa).</p>
        </>
      )}
    </div>
  );
}
