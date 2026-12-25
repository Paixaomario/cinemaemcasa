'use client';

import { useEffect, useState } from 'react';
import { VoltarAdmin } from '@/components/BotaoTresD';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';

interface Pedido { id: string; titulo: string; tipo: string; obs: string | null; status: string; criado_em: string }

export default function AdminPedidosPage() {
  const [lista, setLista] = useState<Pedido[] | null>(null);
  const [erro, setErro] = useState('');

  const carregar = async () => {
    const { data, error } = await supabaseBrowser.from('pedidos_titulo').select('*').order('criado_em', { ascending: false }).limit(100);
    if (error) setErro('Sem acesso ou tabela não criada (rode supabase/MELHORIAS-3.sql). ' + error.message);
    setLista((data || []) as Pedido[]);
  };
  useEffect(() => { carregar(); }, []);

  const mudar = async (id: string, status: string) => {
    setLista((l) => (l || []).map((p) => (p.id === id ? { ...p, status } : p)));
    await supabaseBrowser.from('pedidos_titulo').update({ status }).eq('id', id);
  };
  const apagar = async (id: string) => {
    if (!window.confirm('Apagar este pedido?')) return;
    setLista((l) => (l || []).filter((p) => p.id !== id));
    await supabaseBrowser.from('pedidos_titulo').delete().eq('id', id);
  };

  // pedidos repetidos aparecem juntos no topo da contagem
  const contagem = new Map<string, number>();
  (lista || []).filter((p) => p.status === 'pendente').forEach((p) => contagem.set(p.titulo.toLowerCase(), (contagem.get(p.titulo.toLowerCase()) || 0) + 1));

  return (
    <div className="px-6 pt-10 pb-24 max-w-[800px]">
      <VoltarAdmin />
      <h1 className="text-xl font-medium my-3">Pedidos de títulos</h1>
      {erro && <p className="text-red-400 text-sm mb-3">{erro}</p>}
      {lista && lista.length === 0 && !erro && <p className="text-sm text-white/70">Nenhum pedido ainda.</p>}
      <ul className="flex flex-col gap-2">
        {(lista || []).map((p) => (
          <li key={p.id} className="bg-card border border-border rounded-card px-3 py-2 text-sm">
            <p>{p.titulo} <span className="text-white/50">({p.tipo})</span> {(contagem.get(p.titulo.toLowerCase()) || 0) > 1 && p.status === 'pendente' && <span className="text-gold text-[0.75rem]">· pedido {contagem.get(p.titulo.toLowerCase())}×</span>}</p>
            {p.obs && <p className="text-[0.75rem] text-white/60">{p.obs}</p>}
            <p className="text-[0.6875rem] text-white/40">{new Date(p.criado_em).toLocaleString('pt-BR')} · {p.status}</p>
            <div className="flex gap-3 mt-1.5 text-[0.75rem]">
              {p.status === 'pendente' && <button onClick={() => mudar(p.id, 'procurando')} className="focusable underline text-gold">Estou procurando</button>}
              <button onClick={() => mudar(p.id, 'atendido')} className="focusable underline text-green-400">Marcar adicionado</button>
              <button onClick={() => mudar(p.id, 'recusado')} className="focusable underline text-white/70">Recusar</button>
              <button onClick={() => mudar(p.id, 'pendente')} className="focusable underline text-white/70">Reabrir</button>
              <button onClick={() => apagar(p.id)} className="focusable underline text-red-400">Apagar</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
