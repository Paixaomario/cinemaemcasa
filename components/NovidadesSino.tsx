'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';

interface Novo {
  id: number;
  titulo: string;
  created_at: string;
}

const VISTO = 'novidades_visto_em';

// Sino de novidades: filmes cadastrados nos últimos 7 dias. A bolinha
// mostra quantos chegaram desde a última vez que você abriu o sino.
// Uma única consulta leve por sessão (plano gratuito).
export function NovidadesSino() {
  const pathname = usePathname();
  const [itens, setItens] = useState<Novo[]>([]);
  const [aberto, setAberto] = useState(false);
  const [vistoEm, setVistoEm] = useState(0);

  useEffect(() => {
    try {
      setVistoEm(Number(localStorage.getItem(VISTO) || 0));
      const cache = sessionStorage.getItem('novidades_cache');
      if (cache) {
        const { ate, lista } = JSON.parse(cache);
        if (Date.now() < ate) return setItens(lista);
      }
    } catch {
      // segue sem cache
    }
    const limite = new Date(Date.now() - 7 * 86_400_000).toISOString();
    supabaseBrowser
      .from('cinema')
      .select('id,titulo,created_at')
      .eq('type', 'movie')
      .gte('created_at', limite)
      .order('created_at', { ascending: false })
      .limit(10)
      .then(({ data }) => {
        const lista = (data || []) as Novo[];
        setItens(lista);
        try {
          sessionStorage.setItem('novidades_cache', JSON.stringify({ ate: Date.now() + 600_000, lista }));
        } catch {
          // ignora
        }
      });
  }, []);

  if (pathname.includes('/assistir') || pathname.startsWith('/login') || pathname.startsWith('/perfil')) return null;

  const novos = itens.filter((i) => new Date(i.created_at).getTime() > vistoEm).length;

  const alternar = () => {
    setAberto((v) => !v);
    if (!aberto) {
      const agora = Date.now();
      setVistoEm(agora);
      try {
        localStorage.setItem(VISTO, String(agora));
      } catch {
        // ignora
      }
    }
  };

  return (
    <div className="fixed top-3 right-3 z-[120]">
      <button
        onClick={alternar}
        aria-label="Novidades"
        className="focusable relative w-10 h-10 rounded-full bg-black/60 backdrop-blur flex items-center justify-center text-white"
      >
        <i className="ti ti-bell text-lg" aria-hidden="true" />
        {novos > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-gold text-black text-[11px] font-bold flex items-center justify-center">
            {novos}
          </span>
        )}
      </button>
      {aberto && (
        <div className="absolute right-0 mt-2 w-[260px] max-h-[60vh] overflow-y-auto bg-panel border border-border rounded-card p-2 shadow-[0_6px_24px_rgba(0,0,0,0.7)]">
          <p className="text-[12px] text-textmuted px-2 py-1">Chegou nos últimos 7 dias</p>
          {itens.length === 0 && <p className="text-[13px] px-2 py-2 text-white/70">Nada novo por enquanto.</p>}
          {itens.map((i) => (
            <Link key={i.id} href={`/filmes/${i.id}`} onClick={() => setAberto(false)} className="focusable block px-2 py-2 text-[13px] text-white rounded hover:bg-white/10">
              {i.titulo}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
