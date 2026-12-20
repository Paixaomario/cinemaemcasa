'use client';

import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { VoltarAdmin } from '@/components/BotaoTresD';

interface Linha { tipo: string; id: number; titulo: string; criado: string | null; detalhe: string; entra: boolean; motivo: string }

// Diagnóstico: últimos cadastros e se entram na seção "Recém Chegados" (últimos 7 dias).
export default function RecentesPage() {
  const [linhas, setLinhas] = useState<Linha[] | null>(null);

  useEffect(() => {
    (async () => {
      const limite = Date.now() - 7 * 86400000;
      const [f, s] = await Promise.all([
        supabaseBrowser.from('cinema').select('id,titulo,created_at,category').eq('type', 'movie').order('created_at', { ascending: false }).limit(8),
        supabaseBrowser.from('series').select('id_n,titulo,created_at,genero').order('id_n', { ascending: false }).limit(8)
      ]);
      const out: Linha[] = [];
      ((f.data || []) as any[]).forEach((x) => {
        const ok = x.created_at && new Date(x.created_at).getTime() >= limite;
        out.push({ tipo: 'Filme', id: x.id, titulo: x.titulo, criado: x.created_at, detalhe: x.category || '', entra: !!ok, motivo: ok ? 'cadastrado há menos de 7 dias' : 'cadastro com mais de 7 dias' });
      });
      ((s.data || []) as any[]).forEach((x) => {
        const sem = !x.created_at;
        const ok = sem || new Date(x.created_at).getTime() >= limite;
        out.push({ tipo: 'Série', id: x.id_n, titulo: x.titulo, criado: x.created_at, detalhe: x.genero || '', entra: ok, motivo: sem ? 'série sem data de cadastro (conta como nova se for das últimas)' : ok ? 'cadastrada há menos de 7 dias' : 'cadastro com mais de 7 dias' });
      });
      setLinhas(out);
    })();
  }, []);

  return (
    <div className="px-4 md:px-8 pt-8 pb-28 max-w-[1000px]">
      <VoltarAdmin />
      <h1 className="text-[clamp(1.4rem,2.2vw,2.8rem)] font-medium mb-1">Últimos cadastros</h1>
      <p className="text-white/60 text-sm mb-4">Veja a data gravada no banco e se o título entra em &ldquo;Recém Chegados&rdquo; (a seção atualiza a cada 10 minutos).</p>
      {!linhas ? <p>Carregando…</p> : (
        <ul className="flex flex-col gap-2">
          {linhas.map((l) => (
            <li key={l.tipo + l.id} className="bg-panel rounded-card p-3 text-[clamp(0.85rem,1.1vw,1.4rem)]">
              <p className="font-medium">{l.tipo} · {l.titulo} <span className="text-white/50">#{l.id}</span></p>
              <p className="text-white/60">Cadastro: {l.criado ? new Date(l.criado).toLocaleString('pt-BR') : 'sem data'} · {l.detalhe}</p>
              <p className={l.entra ? 'text-green-400' : 'text-white/50'}>{l.entra ? '✔ Entra em Recém Chegados' : '✖ Não entra'} — {l.motivo}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
