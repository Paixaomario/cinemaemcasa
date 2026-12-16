'use client';

import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

// Gostei / Não gostei: grava em `ratings` (5 = gostei, 1 = não gostei).
export function BotaoAvaliar({ contentId, contentType }: { contentId: number; contentType: 'movie' | 'series' }) {
  const chave = `${contentType}-${contentId}`;
  const [userId, setUserId] = useState<string | null>(null);
  const [nota, setNota] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabaseBrowser.auth.getUser();
      if (!data.user) return;
      setUserId(data.user.id);
      const { data: r } = await supabaseBrowser
        .from('ratings')
        .select('rating')
        .eq('user_id', data.user.id)
        .eq('content_id', chave)
        .maybeSingle();
      if (r) setNota(r.rating);
    })();
  }, [chave]);

  const avaliar = async (valor: 5 | 1) => {
    if (!userId) {
      window.location.href = '/login';
      return;
    }
    const novo = nota === valor ? null : valor;
    setNota(novo);
    if (novo === null) {
      await supabaseBrowser.from('ratings').delete().eq('user_id', userId).eq('content_id', chave);
    } else {
      await supabaseBrowser
        .from('ratings')
        .upsert({ user_id: userId, content_id: chave, content_type: contentType, rating: novo }, { onConflict: 'user_id,content_id' });
    }
  };

  const base = 'focusable w-12 h-12 rounded-full border border-border flex items-center justify-center text-xl';
  return (
    <div className="flex gap-2" role="group" aria-label="Avaliar">
      <button onClick={() => avaliar(5)} aria-label="Gostei" aria-pressed={nota === 5} className={`${base} ${nota === 5 ? 'bg-gold text-black' : 'bg-white/10 text-white'}`}>
        <i className="ti ti-thumb-up" aria-hidden="true" />
      </button>
      <button onClick={() => avaliar(1)} aria-label="Não gostei" aria-pressed={nota === 1} className={`${base} ${nota === 1 ? 'bg-red-500/80 text-white' : 'bg-white/10 text-white'}`}>
        <i className="ti ti-thumb-down" aria-hidden="true" />
      </button>
    </div>
  );
}
