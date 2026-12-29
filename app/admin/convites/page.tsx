'use client';

import { useEffect, useState } from 'react';
import { VoltarAdmin } from '@/components/BotaoTresD';
import { supabaseBrowser } from '@/lib/supabase/client';
import { CodigosConvite } from '@/components/CodigosConvite';

type Painel = { total: number; ultimos_30d: number; ranking: { nome: string; n: number }[] | null };

// Quem está trazendo gente nova: convites aceitos (cadastros feitos pelo link de convite).
export default function PainelConvitesPage() {
  const [d, setD] = useState<Painel | null>(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    supabaseBrowser.rpc('painel_convites').then(({ data, error }) => {
      if (error) setErro(error.message); else setD(data as Painel);
    });
  }, []);
  const rank = d?.ranking || [];
  return (
    <div className="px-6 md:px-10 pt-10 pb-10 max-w-[800px]">
      <VoltarAdmin />
      <h1 className="text-2xl font-medium my-3">Convites</h1>
      <CodigosConvite />
      {erro && <p className="text-red-400 text-sm">{erro}</p>}
      {!d && !erro && <p className="text-textmuted">Carregando…</p>}
      {d && (
        <>
          <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="rounded-lg p-4 bg-panel border border-border"><p className="text-[0.75rem] text-white/60">Contas criadas por convite</p><p className="text-3xl font-bold text-gold">{d.total}</p></div>
            <div className="rounded-lg p-4 bg-panel border border-border"><p className="text-[0.75rem] text-white/60">Nos últimos 30 dias</p><p className="text-3xl font-bold text-gold">{d.ultimos_30d}</p></div>
          </div>
          <h2 className="font-bold mb-2">Quem mais convidou</h2>
          {rank.length === 0 ? <p className="text-white/70">Ainda ninguém se cadastrou por convite.</p> : (
            <ol className="text-sm">
              {rank.map((r, i) => (
                <li key={i} className="flex justify-between border-b border-border py-1.5"><span>{i + 1}. {r.nome}</span><b>{r.n}</b></li>
              ))}
            </ol>
          )}
        </>
      )}
    </div>
  );
}
