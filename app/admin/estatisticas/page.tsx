'use client';
import { useEffect, useState } from 'react';
import { VoltarAdmin } from '@/components/BotaoTresD';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';

type Linha = { content_id: string; content_type: string; pessoas: number; ultima: string; titulo?: string };

export default function EstatisticasPage() {
  const [dias, setDias] = useState(30);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    (async () => {
      setCarregando(true);
      setErro('');
      const { data, error } = await supabaseBrowser.rpc('estatisticas_assistidos', { dias });
      if (error) {
        setErro('Sem acesso ou função não criada (rode supabase/estatisticas.sql). ' + error.message);
        setCarregando(false);
        return;
      }
      const lista = (data || []) as Linha[];
      const filmes = lista.filter((l) => l.content_type !== 'series' && l.content_type !== 'episode').map((l) => Number(l.content_id)).filter(Boolean);
      const eps = lista.filter((l) => l.content_type === 'series' || l.content_type === 'episode').map((l) => Number(l.content_id)).filter(Boolean);
      const nomes: Record<string, string> = {};
      if (filmes.length) {
        const { data: f } = await supabaseBrowser.from('cinema').select('id,titulo').in('id', filmes);
        (f || []).forEach((x: any) => (nomes[`m${x.id}`] = x.titulo));
      }
      if (eps.length) {
        const { data: e } = await supabaseBrowser.from('episodios').select('id_n,titulo').in('id_n', eps);
        (e || []).forEach((x: any) => (nomes[`e${x.id_n}`] = `Episódio: ${x.titulo}`));
      }
      setLinhas(lista.map((l) => {
        const ep = l.content_type === 'series' || l.content_type === 'episode';
        return { ...l, titulo: nomes[`${ep ? 'e' : 'm'}${l.content_id}`] || l.content_id };
      }));
      setCarregando(false);
    })();
  }, [dias]);

  return (
    <div className="min-h-screen px-6 md:px-10 pt-20 pb-10">
      <VoltarAdmin />
      <h1 className="text-3xl font-heading font-bold my-4">Mais assistidos</h1>
      <div className="flex gap-2 mb-6">
        {[7, 30, 90].map((d) => (
          <button key={d} onClick={() => setDias(d)} className={`focusable rounded px-4 py-2 text-sm ${dias === d ? 'bg-accent text-white' : 'bg-card text-textmuted'}`}>
            {d} dias
          </button>
        ))}
      </div>
      {erro && <p className="text-red-400 text-sm">{erro}</p>}
      {carregando ? <p className="text-textmuted">Carregando…</p> : (
        <ol className="flex flex-col gap-2">
          {linhas.map((l, i) => (
            <li key={l.content_type + l.content_id} className="bg-panel rounded p-3 flex justify-between gap-4">
              <span>{i + 1}. {l.titulo}</span>
              <span className="text-gold shrink-0">{l.pessoas} {l.pessoas === 1 ? 'pessoa' : 'pessoas'}</span>
            </li>
          ))}
          {!linhas.length && !erro && <p className="text-textmuted">Sem dados no período.</p>}
        </ol>
      )}
    </div>
  );
}
