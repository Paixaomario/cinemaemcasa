'use client';

import { useState } from 'react';
import { perfilIdAtual } from '@/lib/perfilAtivo';
import { supabaseBrowser } from '@/lib/supabase/client';

// "Marcar temporada como vista" / "Desmarcar": para quem já assistiu em outro lugar (ou quer limpar). Grava/remove o progresso
// dos episódios do perfil ativo e atualiza o selo "Assistido" na hora, sem recarregar a página.
export function MarcarVistos({ ids }: { ids: number[] }) {
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState('');
  if (ids.length === 0) return null;

  const aplicar = async (visto: boolean) => {
    setOcupado(true);
    setMsg('');
    try {
      const { data: u } = await supabaseBrowser.auth.getUser();
      const userId = u.user?.id;
      if (!userId) { setMsg('Entre na sua conta para marcar.'); return; }
      const perfil = perfilIdAtual();
      const chaves = ids.map((i) => String(-i));
      const { error: e1 } = await supabaseBrowser.from('user_progress').delete().eq('user_id', userId).eq('perfil_id', perfil).in('content_id', chaves);
      if (e1) throw e1;
      if (visto) {
        const agora = new Date().toISOString();
        const { error: e2 } = await supabaseBrowser.from('user_progress').insert(
          ids.map((i) => ({ user_id: userId, perfil_id: perfil, content_id: String(-i), content_type: 'episode', watched_time: 1, duration: 1, last_watched: agora }))
        );
        if (e2) throw e2;
      }
      for (const i of ids) {
        const el = document.querySelector(`[data-episodio="${i}"]`);
        if (visto) el?.setAttribute('data-assistido', '1'); else el?.removeAttribute('data-assistido');
      }
      setMsg(visto ? 'Temporada marcada como vista.' : 'Marcação removida.');
    } catch {
      setMsg('Não foi possível salvar agora. Tente de novo.');
    } finally {
      setOcupado(false);
    }
  };

  const base = 'focusable rounded-lg border border-white/25 px-3 py-1.5 text-[0.8125rem] md:text-[0.9375rem] text-white/85 disabled:opacity-50';
  return (
    <div className="relative z-10 bg-black px-6 md:px-10 pt-4 flex flex-wrap items-center gap-2">
      <button type="button" disabled={ocupado} onClick={() => aplicar(true)} className={base}>✓ Marcar temporada como vista</button>
      <button type="button" disabled={ocupado} onClick={() => aplicar(false)} className={base}>Desmarcar</button>
      {msg && <span role="status" className="text-[0.8125rem] text-gold">{msg}</span>}
    </div>
  );
}
