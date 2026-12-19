'use client';

import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

interface Pedido { id: string; titulo: string; tipo: string; status: string; criado_em: string }
const STATUS: Record<string, string> = { pendente: 'Aguardando', atendido: 'Adicionado ao catálogo', recusado: 'Não será adicionado' };

export default function PedidosPage() {
  const [lista, setLista] = useState<Pedido[]>([]);
  const [titulo, setTitulo] = useState('');
  const [tipo, setTipo] = useState('filme');
  const [obs, setObs] = useState('');
  const [msg, setMsg] = useState('');

  const carregar = async () => {
    const { data } = await supabaseBrowser.from('pedidos_titulo').select('id,titulo,tipo,status,criado_em').order('criado_em', { ascending: false }).limit(30);
    setLista((data || []) as Pedido[]);
  };
  useEffect(() => { carregar(); }, []);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    if (titulo.trim().length < 2) return setMsg('Digite o nome do título.');
    const { data: u } = await supabaseBrowser.auth.getUser();
    if (!u.user) return setMsg('Entre na sua conta para pedir.');
    const pendentes = lista.filter((p) => p.status === 'pendente').length;
    if (pendentes >= 10) return setMsg('Você já tem 10 pedidos aguardando. Espere alguns serem atendidos.');
    const { error } = await supabaseBrowser.from('pedidos_titulo').insert({ user_id: u.user.id, titulo: titulo.trim().slice(0, 120), tipo, obs: obs.trim().slice(0, 300) || null });
    if (error) return setMsg('Não foi possível enviar agora (o administrador precisa rodar supabase/MELHORIAS-3.sql).');
    setTitulo(''); setObs('');
    setMsg('Pedido enviado! Você acompanha o andamento abaixo.');
    carregar();
  };

  return (
    <main className="px-4 md:px-12 pt-8 pb-28 max-w-[720px]">
      <h1 className="text-xl font-medium mb-1">Pedir um título</h1>
      <p className="text-sm text-white/70 mb-5">Não achou o que queria? Conte aqui e o administrador vê o seu pedido.</p>
      <form onSubmit={enviar} className="flex flex-col gap-3 mb-8">
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Nome do filme ou série" aria-label="Nome do título" className="bg-card border border-border rounded-card px-3 py-2.5 text-sm" />
        <div className="flex gap-2">
          {[['filme', 'Filme'], ['serie', 'Série']].map(([v, r]) => (
            <button type="button" key={v} onClick={() => setTipo(v)} className={`focusable rounded-full px-4 py-1.5 text-[0.8125rem] border ${tipo === v ? 'bg-accent border-accent' : 'border-border'}`}>{r}</button>
          ))}
        </div>
        <textarea value={obs} onChange={(e) => setObs(e.target.value)} rows={2} placeholder="Ano, dublado/legendado… (opcional)" aria-label="Observações" className="bg-card border border-border rounded-card px-3 py-2 text-sm" />
        <button className="focusable bg-accent text-white text-sm font-medium rounded-card px-5 py-2.5 self-start">Enviar pedido</button>
        {msg && <p role="status" className="text-sm text-gold">{msg}</p>}
      </form>
      <h2 className="text-base font-medium mb-2">Meus pedidos</h2>
      {lista.length === 0 ? <p className="text-sm text-white/60">Você ainda não fez pedidos.</p> : (
        <ul className="flex flex-col gap-2">
          {lista.map((p) => (
            <li key={p.id} className="bg-card border border-border rounded-card px-3 py-2 text-sm flex justify-between gap-3">
              <span className="truncate">{p.titulo} <span className="text-white/50">({p.tipo})</span></span>
              <span className={`shrink-0 text-[0.75rem] ${p.status === 'atendido' ? 'text-green-400' : p.status === 'recusado' ? 'text-red-400' : 'text-white/60'}`}>{STATUS[p.status] || p.status}</span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
