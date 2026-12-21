'use client';

import { useEffect, useState } from 'react';
import { VoltarAdmin } from '@/components/BotaoTresD';
import { supabaseBrowser } from '@/lib/supabase/client';

type Q = { chave: string; titulo: string; url: string; status: number };

// Links fora do ar (verificação semanal): cole o link novo e salve na hora.
export default function LinksQuebradosPage() {
  const [lista, setLista] = useState<Q[] | null>(null);
  const [novo, setNovo] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');

  const carregar = async () => {
    const { data, error } = await supabaseBrowser.from('saude_links').select('chave,titulo,url,status').eq('ok', false).order('checado_em', { ascending: false }).limit(100);
    if (error) setMsg('Rode supabase/MELHORIAS-6.sql e MELHORIAS-8.sql. ' + error.message);
    setLista((data || []) as Q[]);
  };
  useEffect(() => { carregar(); }, []);

  const salvar = async (q: Q) => {
    const url = (novo[q.chave] || '').trim();
    if (!/^https?:\/\//i.test(url)) return setMsg('Cole um link que comece com https://');
    const id = Number(q.chave.slice(1));
    const r = q.chave[0] === 'f'
      ? await supabaseBrowser.from('cinema').update({ url }).eq('id', id)
      : await supabaseBrowser.from('episodios').update({ arquivo: url }).eq('id_n', id);
    if (r.error) return setMsg('Não salvou: ' + r.error.message);
    await supabaseBrowser.from('saude_links').delete().eq('chave', q.chave);
    setMsg(`Link de “${q.titulo}” atualizado.`);
    setLista((l) => (l || []).filter((x) => x.chave !== q.chave));
  };

  return (
    <div className="px-6 md:px-10 pt-10 pb-10 max-w-[1000px]">
      <VoltarAdmin />
      <h1 className="text-2xl font-medium my-3">Links fora do ar</h1>
      {msg && <p className="text-gold text-sm mb-3">{msg}</p>}
      {lista === null ? <p className="text-textmuted">Carregando…</p> : lista.length === 0 ? <p className="text-white/70">Nenhum link quebrado registrado.</p> : (
        <ul className="flex flex-col gap-3">
          {lista.map((q) => (
            <li key={q.chave} className="bg-panel rounded p-3 text-sm">
              <p className="font-bold">{q.titulo} <span className="text-white/50 font-normal">· erro {q.status || 'sem resposta'}</span></p>
              <p className="text-white/50 break-all mb-2">{q.url}</p>
              <div className="flex gap-2">
                <input value={novo[q.chave] || ''} onChange={(e) => setNovo((n) => ({ ...n, [q.chave]: e.target.value }))} placeholder="Cole o link novo (https://…)" className="flex-1 bg-card border border-border rounded px-3 py-1.5 text-white" />
                <button onClick={() => salvar(q)} className="focusable bg-gold text-black font-bold rounded px-4 py-1.5">Salvar</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
