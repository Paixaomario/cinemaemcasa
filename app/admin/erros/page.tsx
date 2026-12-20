'use client';

import { useEffect, useState } from 'react';
import { VoltarAdmin } from '@/components/BotaoTresD';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';

interface Linha { id: string; content_id: string | null; tipo: string; detalhe: string | null; aparelho: string | null; criado_em: string }

const NOMES: Record<string, string> = { falha: 'Arquivo não carregou', codec: 'Só áudio (codec)', lento: 'Demorou demais', relato: 'Relatado por usuário' };

export default function ErrosPlayerPage() {
  const [linhas, setLinhas] = useState<Linha[] | null>(null);
  const [erro, setErro] = useState('');

  const carregar = async () => {
    await supabaseBrowser.rpc('limpar_erros_antigos');
    const { data, error } = await supabaseBrowser.from('erros_player').select('*').order('criado_em', { ascending: false }).limit(100);
    if (error) {
      setErro('Sem acesso ou tabela não criada (rode supabase/MELHORIAS-2.sql). ' + error.message);
      return setLinhas([]);
    }
    setLinhas((data || []) as Linha[]);
  };
  useEffect(() => { carregar(); }, []);

  const apagar = async (id: string) => {
    if (!window.confirm('Apagar este registro de erro?')) return;
    setLinhas((l) => (l || []).filter((x) => x.id !== id));
    await supabaseBrowser.from('erros_player').delete().eq('id', id);
  };

  // agrupa por título para mostrar o que mais falha
  const contagem = new Map<string, number>();
  (linhas || []).forEach((l) => contagem.set(l.content_id || '?', (contagem.get(l.content_id || '?') || 0) + 1));
  // ALERTA: título com 3+ erros nas últimas 24 h
  const ontem = Date.now() - 86400000;
  const recentes = new Map<string, number>();
  (linhas || []).filter((l) => new Date(l.criado_em).getTime() > ontem).forEach((l) => recentes.set(l.content_id || '?', (recentes.get(l.content_id || '?') || 0) + 1));
  const alertas = Array.from(recentes.entries()).filter(([, n]) => n >= 3);
  const [nomes, setNomes] = useState<Record<string, string>>({});
  useEffect(() => {
    (async () => {
      const f = alertas.filter(([id]) => Number(id) > 0).map(([id]) => Number(id));
      const e = alertas.filter(([id]) => Number(id) < 0).map(([id]) => Math.abs(Number(id)));
      const m: Record<string, string> = {};
      if (f.length) (await supabaseBrowser.from('cinema').select('id,titulo').in('id', f)).data?.forEach((x: any) => (m[String(x.id)] = x.titulo));
      if (e.length) (await supabaseBrowser.from('episodios').select('id_n,titulo').in('id_n', e)).data?.forEach((x: any) => (m[String(-x.id_n)] = `Episódio: ${x.titulo}`));
      setNomes(m);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linhas]);
  const topo = Array.from(contagem.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);

  return (
    <div className="px-6 pt-10 pb-10 max-w-[900px]">
      <VoltarAdmin />
      <h1 className="text-xl font-medium my-3">Erros do player (últimos 30 dias)</h1>
      {erro && <p className="text-red-400 text-sm mb-3">{erro}</p>}
      {linhas === null && <p className="text-white/60 text-sm">Carregando…</p>}
      {linhas && linhas.length === 0 && !erro && <p className="text-white/70 text-sm">Nenhum erro registrado. 🎉</p>}
      {alertas.length > 0 && (
        <div role="alert" className="mb-4 border border-red-500 bg-red-500/10 rounded-card p-3 text-[0.875rem]">
          <p className="font-bold text-red-300 mb-1">⚠ Atenção: títulos com vários erros nas últimas 24 h</p>
          <ul className="list-disc pl-5">
            {alertas.map(([id, n]) => <li key={id}>{nomes[id] || `título ${id}`} — {n} erros</li>)}
          </ul>
          <p className="text-white/60 mt-1">Confira se o arquivo no Archive.org continua no ar.</p>
        </div>
      )}
      {topo.length > 0 && (
        <p className="text-[0.8125rem] text-white/80 mb-4">
          Mais frequentes (id do título): {topo.map(([id, n]) => `${id} (${n}×)`).join(' · ')} — ids negativos são episódios.
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {(linhas || []).map((l) => (
          <li key={l.id} className="bg-card border border-border rounded-card px-3 py-2 text-[0.75rem] flex gap-3 items-start">
            <div className="flex-1 min-w-0">
              <p className="text-[0.8125rem]">{NOMES[l.tipo] || l.tipo} · título {l.content_id}</p>
              <p className="text-white/60">{new Date(l.criado_em).toLocaleString('pt-BR')}</p>
              {l.detalhe && <p className="text-white/50 truncate">{l.detalhe}</p>}
              {l.aparelho && <p className="text-white/40 truncate">{l.aparelho}</p>}
            </div>
            <button onClick={() => apagar(l.id)} className="focusable text-white/70 underline">Apagar</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
