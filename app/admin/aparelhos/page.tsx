'use client';

import { useEffect, useState } from 'react';
import { VoltarAdmin } from '@/components/BotaoTresD';
import { supabaseBrowser } from '@/lib/supabase/client';

type Grupo = { mensagem: string; onde: string; n: number; ultimo: string; rota: string | null; aparelho: string | null };
type Painel = { total_24h: number; total_7d: number; agrupados: Grupo[] | null };

// Erros de tela registrados nos aparelhos (celular, TV, computador): agrupados por mensagem.
export default function PainelAparelhosPage() {
  const [d, setD] = useState<Painel | null>(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    supabaseBrowser.rpc('painel_erros_cliente', { p_limite: 50 }).then(({ data, error }) => {
      if (error) setErro(error.message); else setD(data as Painel);
    });
  }, []);
  const lista = d?.agrupados || [];
  return (
    <div className="px-6 md:px-10 pt-10 pb-10 max-w-[1000px]">
      <VoltarAdmin />
      <h1 className="text-2xl font-medium my-3">Erros nos aparelhos</h1>
      <p className="text-sm text-white/60 mb-4">Telas que travaram em celulares, TVs e computadores (limpeza automática semanal).</p>
      {erro && <p className="text-red-400 text-sm">{erro}</p>}
      {!d && !erro && <p className="text-textmuted">Carregando…</p>}
      {d && (
        <>
          <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="rounded-lg p-4 bg-panel border border-border"><p className="text-[0.75rem] text-white/60">Últimas 24 h</p><p className={`text-3xl font-bold ${d.total_24h ? 'text-red-400' : 'text-gold'}`}>{d.total_24h}</p></div>
            <div className="rounded-lg p-4 bg-panel border border-border"><p className="text-[0.75rem] text-white/60">Últimos 7 dias</p><p className="text-3xl font-bold text-gold">{d.total_7d}</p></div>
          </div>
          {lista.length === 0 ? <p className="text-white/70">Nenhum erro registrado. 🎉</p> : (
            <ul className="text-sm">
              {lista.map((g, i) => (
                <li key={i} className="border-b border-border py-2">
                  <div className="flex justify-between gap-3"><span className="break-words min-w-0">{g.mensagem}</span><b className="shrink-0">{g.n}×</b></div>
                  <p className="text-[0.75rem] text-white/50">{g.onde}{g.rota ? ` · ${g.rota}` : ''}{g.aparelho ? ` · ${g.aparelho}` : ''} · último {new Date(g.ultimo).toLocaleString('pt-BR')}</p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
