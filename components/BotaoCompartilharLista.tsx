'use client';

import { useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { perfilIdAtual } from '@/lib/perfilAtivo';

// Cria um link da "Minha lista" deste perfil (só quem tem conta e está logado consegue abrir).
export function BotaoCompartilharLista() {
  const [msg, setMsg] = useState('');
  const compartilhar = async () => {
    const { data: u } = await supabaseBrowser.auth.getUser();
    if (!u.user) return;
    const perfil = perfilIdAtual();
    const { data: existente } = await supabaseBrowser.from('listas_compartilhadas').select('token').eq('user_id', u.user.id).eq('perfil_id', perfil).maybeSingle();
    let token = existente?.token as string | undefined;
    if (!token) {
      const { data, error } = await supabaseBrowser.from('listas_compartilhadas').insert({ user_id: u.user.id, perfil_id: perfil }).select('token').single();
      if (error || !data) return setMsg('Não foi possível criar o link (rode MELHORIAS-10.sql).');
      token = data.token as string;
    }
    const url = `${window.location.origin}/lista/${token}`;
    try {
      if (navigator.share) { await navigator.share({ title: 'Minha lista no Cinema em Casa', url }); return; }
    } catch { return; }
    try { await navigator.clipboard.writeText(url); setMsg('Link copiado!'); } catch { setMsg(url); }
    setTimeout(() => setMsg(''), 4000);
  };
  return (
    <span className="inline-flex items-center gap-3">
      <button onClick={compartilhar} className="focusable bg-white/10 border border-white/20 rounded-full px-4 py-1.5 text-[0.875rem]">Compartilhar lista</button>
      {msg && <span className="text-gold text-[0.8125rem]">{msg}</span>}
    </span>
  );
}
