'use client';

import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

// Admin = profiles.is_admin OU e-mail "mpaixaodesigner…". Quando é admin, também conta os pedidos
// de título pendentes (bolinha numérica no menu). Uma consulta leve por sessão (cache de 2 min).
export function useAdmin(chave?: string) {
  const [estado, setEstado] = useState<{ admin: boolean; pedidos: number }>({ admin: false, pedidos: 0 });
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const c = sessionStorage.getItem('admin_estado_v1');
        if (c) {
          const { ate, v } = JSON.parse(c);
          if (Date.now() < ate) return vivo && setEstado(v);
        }
      } catch { /* sem cache */ }
      const { data: u } = await supabaseBrowser.auth.getUser();
      if (!u.user) return;
      const { data: p } = await supabaseBrowser.from('profiles').select('is_admin').eq('id', u.user.id).maybeSingle();
      const admin = !!p?.is_admin || /^mpaixaodesigner/i.test(u.user.email || '');
      let pedidos = 0;
      if (admin) {
        const r = await supabaseBrowser.from('pedidos_titulo').select('id', { count: 'exact', head: true }).eq('status', 'pendente');
        pedidos = r.count || 0;
      }
      const v = { admin, pedidos };
      if (vivo) setEstado(v);
      try { sessionStorage.setItem('admin_estado_v1', JSON.stringify({ ate: Date.now() + 120000, v })); } catch { /* ignora */ }
    })();
    return () => { vivo = false; };
  }, [chave]);
  return estado;
}

export function Bolinha({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-gold text-black text-[0.6875rem] font-bold flex items-center justify-center">
      {n > 99 ? '99+' : n}
    </span>
  );
}
