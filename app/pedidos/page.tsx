'use client';

import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

interface Pedido { id: string; titulo: string; tipo: string; status: string; criado_em: string }
const STATUS: Record<string, string> = { pendente: 'Recebido', procurando: 'Procurando o arquivo', atendido: 'Adicionado ao catálogo', recusado: 'Não será adicionado' };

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
    const pendentes = lista.filter((p) => p.status === 'pendente' || p.status === 'procurando').length;
    if (pendentes >= 10) return setMsg('Você já tem 10 pedidos aguardando. Espere alguns serem atendidos.');
    const { error } = await supabaseBrowser.from('pedidos_titulo').insert({ user_id: u.user.id, titulo: titulo.trim().slice(0, 120), tipo, obs: obs.trim().slice(0, 300) || null });
    if (error) return setMsg('Não foi possível enviar agora (o administrador precisa rodar supabase/MELHORIAS-3.sql).');
    setTitulo(''); setObs('');
    setMsg('Pedido enviado! Você acompanha o andamento abaixo.');
    carregar();
  };

  return (
    <main className="px-4 md:px-12 pt-8 pb-28 max-w-[min(100%,64rem)]">
      <h1 className="text-[clamp(1.5rem,2.6vw,3.4rem)] font-medium mb-1">Pedir um título</h1>
      <p className="text-[clamp(1rem,1.4vw,2rem)] text-white/70 mb-5">Não achou o que queria? Conte aqui e o administrador vê o seu pedido.</p>
      <form onSubmit={enviar} className="flex flex-col gap-[clamp(0.75rem,1vw,1.5rem)] mb-8">
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Nome do filme ou série" aria-label="Nome do título" className="bg-card border border-border rounded-card px-4 py-[clamp(0.6rem,0.9vw,1.2rem)] text-[clamp(1rem,1.4vw,2rem)]" />
        <div className="flex gap-2">
          {[['filme', 'Filme'], ['serie', 'Série']].map(([v, r]) => (
            <button type="button" key={v} onClick={() => setTipo(v)} className={`focusable rounded-full px-[clamp(1rem,1.5vw,2.2rem)] py-[clamp(0.4rem,0.6vw,0.9rem)] text-[clamp(0.9rem,1.25vw,1.8rem)] border ${tipo === v ? 'bg-accent border-accent' : 'border-border'}`}>{r}</button>
          ))}
        </div>
        <textarea value={obs} onChange={(e) => setObs(e.target.value)} rows={2} placeholder="Ano, dublado/legendado… (opcional)" aria-label="Observações" className="bg-card border border-border rounded-card px-4 py-3 text-[clamp(1rem,1.4vw,2rem)]" />
        <button className="focusable bg-accent text-white text-[clamp(1rem,1.4vw,2rem)] font-medium rounded-card px-[clamp(1.25rem,2vw,3rem)] py-[clamp(0.6rem,0.9vw,1.3rem)] self-start">Enviar pedido</button>
        {msg && <p role="status" className="text-[clamp(1rem,1.4vw,2rem)] text-gold">{msg}</p>}
      </form>
      <h2 className="text-[clamp(1.15rem,1.8vw,2.4rem)] font-medium mb-2">Meus pedidos</h2>
      {lista.length === 0 ? <p className="text-[clamp(1rem,1.4vw,2rem)] text-white/60">Você ainda não fez pedidos.</p> : (
        <ul className="flex flex-col gap-2">
          {lista.map((p) => (
            <li key={p.id} className="bg-card border border-border rounded-card px-4 py-[clamp(0.5rem,0.8vw,1.1rem)] text-[clamp(1rem,1.4vw,2rem)]">
              <div className="flex justify-between gap-3">
                <span className="truncate">{p.titulo} <span className="text-white/50">({p.tipo})</span></span>
                <span className={`shrink-0 text-[clamp(0.85rem,1.15vw,1.7rem)] ${p.status === 'atendido' ? 'text-green-400' : p.status === 'recusado' ? 'text-red-400' : p.status === 'procurando' ? 'text-gold' : 'text-white/60'}`}>{STATUS[p.status] || p.status}</span>
              </div>
              {p.status !== 'recusado' && (
                <div className="flex items-center gap-1.5 mt-1.5" aria-hidden="true">
                  {[0, 1, 2].map((i) => {
                    const etapa = p.status === 'atendido' ? 2 : p.status === 'procurando' ? 1 : 0;
                    return <span key={i} className={`h-1 flex-1 rounded-full ${i <= etapa ? (p.status === 'atendido' ? 'bg-green-400' : 'bg-gold') : 'bg-white/15'}`} />;
                  })}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
