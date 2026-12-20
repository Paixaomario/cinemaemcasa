'use client';

import { useEffect, useState } from 'react';
import { VoltarAdmin } from '@/components/BotaoTresD';
import { AreaRestrita } from '@/components/AreaRestrita';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';

interface Regra {
  id: string;
  chave: string;
  exibir_de: string | null;
  exibir_ate: string | null;
  destaque: string | null;
  ativo: boolean;
}

// datetime-local (horário local do navegador) <-> ISO
const paraInput = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const paraIso = (v: string) => (v ? new Date(v).toISOString() : null);

// Programação de seções (admin): escolha o trecho do nome da seção, quando
// aparece, quando some e se tem destaque neon. Sem mexer em SQL.
export default function AdminProgramacaoPage() {
  const router = useRouter();
  const [autorizado, setAutorizado] = useState<boolean | null>(null);
  const [regras, setRegras] = useState<Regra[]>([]);
  const [erro, setErro] = useState('');
  const [nova, setNova] = useState({ chave: '', de: '', ate: '', destaque: '' });

  const carregar = async () => {
    const { data, error } = await supabaseBrowser.from('secoes_programadas').select('*').order('criado_em', { ascending: false });
    if (error) setErro('Rode primeiro o arquivo supabase/secoes_programadas.sql no Supabase.');
    setRegras((data || []) as Regra[]);
  };

  useEffect(() => {
    (async () => {
      const { data: u } = await supabaseBrowser.auth.getUser();
      if (!u.user) return router.push('/login');
      const { data: perfil } = await supabaseBrowser.from('profiles').select('is_admin').eq('id', u.user.id).maybeSingle();
      setAutorizado(!!perfil?.is_admin);
      if (perfil?.is_admin) carregar();
    })();
  }, [router]);

  const criar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro('');
    if (!nova.chave.trim()) return setErro('Digite um trecho do nome da seção (ex.: natal).');
    const { error } = await supabaseBrowser.from('secoes_programadas').insert({
      chave: nova.chave.trim(),
      exibir_de: paraIso(nova.de),
      exibir_ate: paraIso(nova.ate),
      destaque: nova.destaque || null
    });
    if (error) return setErro('Não foi possível salvar (você é administrador?).');
    setNova({ chave: '', de: '', ate: '', destaque: '' });
    carregar();
  };

  const alternar = async (r: Regra) => {
    await supabaseBrowser.from('secoes_programadas').update({ ativo: !r.ativo }).eq('id', r.id);
    carregar();
  };
  const apagar = async (r: Regra) => {
    if (!window.confirm('Apagar esta regra de programação?')) return;
    await supabaseBrowser.from('secoes_programadas').delete().eq('id', r.id);
    carregar();
  };

  if (autorizado === null) return null;
  if (!autorizado) return <AreaRestrita />;

  return (
    <div className="px-6 md:px-10 pt-10 pb-24 max-w-[820px]">
      <VoltarAdmin />
      <h1 className="text-xl font-medium mt-3 mb-1">Programação de seções</h1>
      <p className="text-[0.8125rem] text-textmuted mb-5">
        A seção cujo nome contém o trecho aparece só entre as datas (horário do seu aparelho). Sem datas = sempre visível.
      </p>

      <form onSubmit={criar} className="bg-panel border border-border rounded-card p-4 flex flex-col gap-3 mb-6">
        <input value={nova.chave} onChange={(e) => setNova({ ...nova, chave: e.target.value })} placeholder="Trecho do nome (ex.: natal)" className="bg-card border border-border rounded-card px-3 py-2 text-sm text-white" />
        <label className="text-[0.75rem] text-textmuted">Aparece em
          <input type="datetime-local" value={nova.de} onChange={(e) => setNova({ ...nova, de: e.target.value })} className="block mt-1 bg-card border border-border rounded-card px-3 py-2 text-sm text-white" />
        </label>
        <label className="text-[0.75rem] text-textmuted">Some em
          <input type="datetime-local" value={nova.ate} onChange={(e) => setNova({ ...nova, ate: e.target.value })} className="block mt-1 bg-card border border-border rounded-card px-3 py-2 text-sm text-white" />
        </label>
        <label className="text-[0.75rem] text-textmuted">Destaque
          <select value={nova.destaque} onChange={(e) => setNova({ ...nova, destaque: e.target.value })} className="block mt-1 bg-card border border-border rounded-card px-3 py-2 text-sm text-white">
            <option value="">Normal</option>
            <option value="neon">Neon (título brilhante)</option>
            <option value="natal">Natalino (luzes, neve, fundo vermelho e verde)</option>
          </select>
        </label>
        {erro && <p className="text-[0.75rem] text-red-400">{erro}</p>}
        <button type="submit" className="focusable bg-accent text-white text-sm rounded-card py-2.5">Adicionar</button>
      </form>

      <ul className="flex flex-col gap-2">
        {regras.map((r) => (
          <li key={r.id} className="bg-panel border border-border rounded-card p-3 flex items-center gap-3">
            <div className="flex-1 text-[0.8125rem]">
              <p className="font-medium">“{r.chave}” {r.destaque && <span className="text-gold">· {r.destaque}</span>} {!r.ativo && <span className="text-textmuted">· desligada</span>}</p>
              <p className="text-textmuted">
                {r.exibir_de ? new Date(r.exibir_de).toLocaleString('pt-BR') : 'já visível'} → {r.exibir_ate ? new Date(r.exibir_ate).toLocaleString('pt-BR') : 'sem data para sumir'}
              </p>
            </div>
            <button onClick={() => alternar(r)} className="focusable text-[0.75rem] text-white/80 underline">{r.ativo ? 'Desligar' : 'Ligar'}</button>
            <button onClick={() => apagar(r)} className="focusable text-[0.75rem] text-red-400">Apagar</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
