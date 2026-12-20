'use client';

import { useEffect, useState } from 'react';
import { VoltarAdmin } from '@/components/BotaoTresD';
import { supabaseBrowser } from '@/lib/supabase/client';

// Plano grátis do Supabase: 500 MB de banco. Mostra quanto já foi usado (Vercel: veja vercel.com → Usage).
export default function UsoPage() {
  const [d, setD] = useState<any>(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    supabaseBrowser.rpc('painel_uso').then(({ data, error }) => (error ? setErro('Rode supabase/MELHORIAS-7.sql. ' + error.message) : setD(data?.[0])));
  }, []);
  const mb = Number(d?.banco_mb ?? 0);
  const pct = Math.min(100, (mb / 500) * 100);
  return (
    <div className="px-6 md:px-10 pt-10 pb-10 max-w-[900px]">
      <VoltarAdmin />
      <h1 className="text-2xl font-medium my-3">Uso dos planos grátis</h1>
      {erro && <p className="text-red-400 text-sm">{erro}</p>}
      {d && (
        <>
          <div className="bg-panel rounded p-4 mb-4">
            <p className="text-sm text-white/70 mb-2">Banco de dados: {mb} MB de 500 MB ({pct.toFixed(1)}%)</p>
            <div className="h-3 bg-white/15 rounded"><div className={`h-full rounded ${pct > 80 ? 'bg-red-500' : 'bg-gold'}`} style={{ width: `${pct}%` }} /></div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[['Contas', d.usuarios], ['Aparelhos com aviso', d.aparelhos_push], ['Registros de progresso', d.linhas_progresso]].map(([r, v]) => (
              <div key={String(r)} className="bg-panel rounded p-4"><p className="text-2xl font-bold text-gold">{String(v)}</p><p className="text-xs text-white/60">{r}</p></div>
            ))}
          </div>
          <p className="text-white/60 text-sm mt-4">Vercel (invocações, banda) e Supabase (egress) aparecem nos painéis deles, em Usage.</p>
        </>
      )}
    </div>
  );
}
