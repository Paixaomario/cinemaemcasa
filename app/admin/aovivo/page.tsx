'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';

interface Linha { email: string; aparelho: string; ultima_vez: string }

// Telas ativas nos últimos 15 minutos. Atualiza a cada 60 s só enquanto a página está aberta e visível.
export default function AoVivoPage() {
  const [linhas, setLinhas] = useState<Linha[] | null>(null);
  const [erro, setErro] = useState('');

  const carregar = async () => {
    const { data, error } = await supabaseBrowser.rpc('aparelhos_ativos', { minutos: 15 });
    if (error) { setErro('Sem acesso ou função não criada (rode supabase/MELHORIAS-4.sql). ' + error.message); return setLinhas([]); }
    setErro('');
    setLinhas((data || []) as Linha[]);
  };

  useEffect(() => {
    carregar();
    const t = setInterval(() => { if (document.visibilityState === 'visible') carregar(); }, 60000);
    return () => clearInterval(t);
  }, []);

  const porConta = new Map<string, number>();
  (linhas || []).forEach((l) => porConta.set(l.email, (porConta.get(l.email) || 0) + 1));

  return (
    <div className="px-6 pt-10 pb-10 max-w-[900px]">
      <Link href="/admin" className="text-[0.875rem] underline">← Admin</Link>
      <h1 className="text-2xl font-medium my-3">Quem está assistindo agora</h1>
      <p className="text-white/60 text-sm mb-4">Telas ativas nos últimos 15 minutos · {linhas?.length ?? 0} tela(s) · {porConta.size} conta(s)</p>
      {erro && <p className="text-red-400 text-sm mb-3">{erro}</p>}
      {linhas === null ? <p className="text-textmuted">Carregando…</p> : linhas.length === 0 && !erro ? (
        <p className="text-white/70">Ninguém com tela ativa agora.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {linhas.map((l, i) => (
            <li key={i} className="bg-panel rounded p-3 flex justify-between gap-4 text-sm">
              <span className="min-w-0 truncate">{l.email} · {l.aparelho}</span>
              <span className="text-white/60 shrink-0">{new Date(l.ultima_vez).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
            </li>
          ))}
        </ul>
      )}
      <button onClick={carregar} className="focusable mt-4 bg-card rounded px-4 py-2 text-sm">Atualizar agora</button>
    </div>
  );
}
