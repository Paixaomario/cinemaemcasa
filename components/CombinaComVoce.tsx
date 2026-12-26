'use client';

import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { perfilIdAtual } from '@/lib/perfilAtivo';

// Selo "Combina com você": compara os gêneros do título com os filmes que o perfil ativo mais assistiu.
// Roda no navegador (a página do título é em cache e igual para todos). Falha em silêncio.
export function CombinaComVoce({ generos }: { generos: string[] }) {
  const [combina, setCombina] = useState('');
  const chave = generos.join('|');
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const alvo = chave.split('|').map((g) => g.trim().toLowerCase()).filter(Boolean);
        if (!alvo.length) return;
        const { data: u } = await supabaseBrowser.auth.getUser();
        if (!u.user) return;
        const { data: prog } = await supabaseBrowser.from('user_progress').select('content_id')
          .eq('user_id', u.user.id).eq('perfil_id', perfilIdAtual()).order('last_watched', { ascending: false }).limit(40);
        const ids = (prog || []).map((p) => Number(p.content_id)).filter((n) => n > 0);
        if (ids.length < 3) return;
        const { data: filmes } = await supabaseBrowser.from('cinema').select('category').in('id', ids);
        const conta = new Map<string, number>();
        (filmes || []).forEach((f: { category: string | null }) =>
          String(f.category || '').split(/[,/]/).map((g) => g.trim().toLowerCase()).filter(Boolean).forEach((g) => conta.set(g, (conta.get(g) || 0) + 1)));
        const top = Array.from(conta.entries()).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => g);
        const achou = top.find((g) => alvo.some((a) => a === g || a.includes(g) || g.includes(a)));
        if (vivo && achou) setCombina(achou);
      } catch { /* sem selo */ }
    })();
    return () => { vivo = false; };
  }, [chave]);
  if (!combina) return null;
  return (
    <p className="inline-flex items-center gap-1.5 self-start rounded-full bg-[#E8C97A]/15 border border-[#E8C97A]/50 text-[#E8C97A] px-3 py-1 text-[clamp(0.8rem,1.1vw,1.3rem)] font-semibold">
      <i className="ti ti-sparkles" aria-hidden="true" /> Combina com você <span className="font-normal text-white/70">· você curte {combina}</span>
    </p>
  );
}
