'use client';

import { useEffect, useRef, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

// Celular como controle remoto da TV (mesma conta logada nos dois). Abra /controle no celular.
export default function ControlePage() {
  const canal = useRef<ReturnType<typeof supabaseBrowser.channel> | null>(null);
  const [pronto, setPronto] = useState<boolean | null>(null);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const { data } = await supabaseBrowser.auth.getUser();
      if (!data.user) { setPronto(false); return; }
      const c = supabaseBrowser.channel(`controle:${data.user.id}`, { config: { broadcast: { self: false } } });
      c.subscribe((st) => { if (vivo && st === 'SUBSCRIBED') setPronto(true); });
      canal.current = c;
    })();
    return () => { vivo = false; if (canal.current) supabaseBrowser.removeChannel(canal.current); };
  }, []);

  const enviar = (c: string) => { canal.current?.send({ type: 'broadcast', event: 'cmd', payload: { c } }); try { navigator.vibrate?.(15); } catch { /* ok */ } };
  const B = ({ c, children, cls = '' }: { c: string; children: React.ReactNode; cls?: string }) => (
    <button onClick={() => enviar(c)} className={`active:scale-95 bg-white/10 border border-white/20 rounded-2xl text-[1.5rem] font-bold h-20 ${cls}`}>{children}</button>
  );
  if (pronto === false) return <p className="p-6 text-white/70">Entre na sua conta (a mesma da TV) para usar o controle.</p>;
  return (
    <div className="px-5 pt-8 pb-28 max-w-sm mx-auto select-none">
      <h1 className="text-xl font-heading font-bold mb-1">Controle da TV</h1>
      <p className="text-white/60 text-sm mb-5">{pronto ? 'Conectado. Use na TV que está com a mesma conta.' : 'Conectando…'}</p>
      <div className="grid grid-cols-3 gap-3 mb-4">
        <span /><B c="cima">▲</B><span />
        <B c="esquerda">◀</B><B c="ok" cls="bg-gold !text-black">OK</B><B c="direita">▶</B>
        <span /><B c="baixo">▼</B><span />
      </div>
      <div className="grid grid-cols-3 gap-3 mb-3">
        <B c="menos10" cls="text-[1.125rem]">⟲ 10 s</B><B c="playpause" cls="text-[1.125rem]">⏯</B><B c="mais10" cls="text-[1.125rem]">10 s ⟳</B>
      </div>
      <B c="voltar" cls="w-full text-[1.125rem]">⬅ Voltar</B>
    </div>
  );
}
