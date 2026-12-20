'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { VoltarAdmin } from '@/components/BotaoTresD';
import { supabaseBrowser } from '@/lib/supabase/client';

type Linha = { id: number; titulo: string; year: number | null };

const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Títulos repetidos no catálogo (mesmo nome e ano): só leitura, para você decidir qual manter.
export default function DuplicadosPage() {
  const [grupos, setGrupos] = useState<Linha[][] | null>(null);
  useEffect(() => {
    (async () => {
      const todos: Linha[] = [];
      for (let de = 0; de < 20000; de += 1000) {
        const { data } = await supabaseBrowser.from('cinema').select('id,titulo,year').eq('type', 'movie').range(de, de + 999);
        if (!data) break;
        todos.push(...(data as Linha[]));
        if (data.length < 1000) break;
      }
      const m = new Map<string, Linha[]>();
      for (const f of todos) {
        const k = `${norm(f.titulo || '')}|${f.year ?? ''}`;
        m.set(k, [...(m.get(k) || []), f]);
      }
      setGrupos(Array.from(m.values()).filter((g) => g.length > 1));
    })();
  }, []);
  return (
    <div className="px-6 md:px-10 pt-10 pb-10 max-w-[900px]">
      <VoltarAdmin />
      <h1 className="text-2xl font-medium my-3">Títulos duplicados</h1>
      {grupos === null ? <p className="text-textmuted">Procurando…</p> : grupos.length === 0 ? <p className="text-white/70">Nenhum duplicado encontrado.</p> : (
        <ul className="flex flex-col gap-3">
          {grupos.map((g) => (
            <li key={g[0].id} className="bg-panel rounded p-3 text-sm">
              <p className="font-bold mb-1">{g[0].titulo} {g[0].year ? `(${g[0].year})` : ''} — {g.length} cópias</p>
              {g.map((f) => <Link key={f.id} href={`/filmes/${f.id}`} className="focusable inline-block mr-3 text-gold underline">id {f.id}</Link>)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
