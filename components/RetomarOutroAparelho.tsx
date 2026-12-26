'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';
import { perfilIdAtual } from '@/lib/perfilAtivo';
import { idDoAparelho } from '@/components/RastroAparelho';

type P = { href: string; titulo: string | null; segundos: number; rotulo: string };
const fmt = (s: number) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? `${h}:${String(m).padStart(2, '0')}` : String(m)) + ':' + String(x).padStart(2, '0'); };

// Na home: "Você parou X em 32:10 no celular. Continuar aqui?" quando o último ponto assistido foi em OUTRO aparelho (nas últimas 24 h).
export function RetomarOutroAparelho() {
  const [p, setP] = useState<P | null>(null);
  useEffect(() => {
    (async () => {
      try {
        if (sessionStorage.getItem('cec-retomar-dispensado')) return;
        const { data: u } = await supabaseBrowser.auth.getUser();
        if (!u.user) return;
        const desde = new Date(Date.now() - 24 * 3600_000).toISOString();
        const { data } = await supabaseBrowser.from('progresso_aparelho').select('href,titulo,segundos,rotulo,aparelho')
          .eq('user_id', u.user.id).eq('perfil_id', perfilIdAtual()).gte('atualizado_em', desde).maybeSingle();
        if (data && data.aparelho !== idDoAparelho() && data.segundos >= 60) setP(data as P);
      } catch { /* sem aviso */ }
    })();
  }, []);
  if (!p) return null;
  const fechar = () => { try { sessionStorage.setItem('cec-retomar-dispensado', '1'); } catch { /* ok */ } setP(null); };
  return (
    <div role="status" className="relative z-[101] mx-3 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/40 bg-black/80 px-4 py-3">
      <p className="text-[0.9rem] text-white/90 min-w-0">
        Você parou {p.titulo ? <b>{p.titulo}</b> : 'um título'} em <b className="text-gold">{fmt(p.segundos)}</b> no {p.rotulo}. Continuar aqui?
      </p>
      <div className="flex gap-2 shrink-0">
        <Link href={p.href} onClick={fechar} className="focusable rounded-full bg-gold text-black font-bold px-4 py-1.5 text-[0.8125rem]">Continuar</Link>
        <button type="button" onClick={fechar} className="focusable rounded-full border border-border text-white/70 px-4 py-1.5 text-[0.8125rem]">Agora não</button>
      </div>
    </div>
  );
}
