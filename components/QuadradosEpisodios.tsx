'use client';

import { useEffect, useState } from 'react';
import { perfilIdAtual } from '@/lib/perfilAtivo';
import { supabaseBrowser } from '@/lib/supabase/client';

// Linha de quadradinhos da temporada: um por episódio (dourado = visto, meio dourado = em andamento).
export function QuadradosEpisodios({ episodios }: { episodios: { id_n: number; numero_episodio: number }[] }) {
  const [estado, setEstado] = useState<Record<number, 'visto' | 'meio'>>({});
  const chave = episodios.map((e) => e.id_n).join(',');
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const { data: u } = await supabaseBrowser.auth.getUser();
        if (!u.user || !episodios.length) return;
        const { data } = await supabaseBrowser.from('user_progress').select('content_id,watched_time,duration')
          .eq('user_id', u.user.id).eq('perfil_id', perfilIdAtual()).in('content_id', episodios.map((e) => String(-e.id_n)));
        if (!vivo) return;
        const novo: Record<number, 'visto' | 'meio'> = {};
        (data || []).forEach((r: any) => {
          const razao = Number(r.duration) > 0 ? Number(r.watched_time) / Number(r.duration) : 0;
          novo[-Number(r.content_id)] = razao > 0.95 ? 'visto' : razao > 0.02 ? 'meio' : undefined as never;
        });
        setEstado(novo);
      } catch { /* sem marcação */ }
    })();
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  if (episodios.length < 2) return null;
  const vistos = Object.values(estado).filter((v) => v === 'visto').length;
  return (
    <div className="px-6 md:px-10 pt-4 bg-black relative z-10">
      <div className="flex flex-wrap items-center gap-1.5" role="img" aria-label={`${vistos} de ${episodios.length} episódios vistos`}>
        {episodios.map((e) => (
          <span key={e.id_n} title={`Episódio ${e.numero_episodio}`}
            className={`w-4 h-4 md:w-5 md:h-5 rounded-[3px] border ${estado[e.id_n] === 'visto' ? 'bg-[#E8C97A] border-[#E8C97A]' : estado[e.id_n] === 'meio' ? 'bg-gradient-to-r from-[#E8C97A] to-transparent border-[#E8C97A]/70' : 'border-white/30'}`} />
        ))}
        <span className="ml-2 text-[0.8125rem] text-white/70">{vistos} de {episodios.length} vistos</span>
      </div>
    </div>
  );
}
