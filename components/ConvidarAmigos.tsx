'use client';

import { useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

const TEXTO = 'Te convidei para o Cinema em Casa: seu cinema nas mãos ou em casa, você escolhe! Filmes e séries em qualquer tela. Entre aqui:';

// Botão "Convidar": abre o menu de compartilhar do aparelho (WhatsApp, Telegram...) ou copia o texto pronto com o link.
export function ConvidarAmigos() {
  const [msg, setMsg] = useState('');
  const convidar = async () => {
    let url = (process.env.NEXT_PUBLIC_SITE_URL || window.location.origin).replace(/\/$/, '');
    try {
      // link rastreado: quem se cadastrar por ele conta como convidado seu
      const { data: u } = await supabaseBrowser.auth.getUser();
      if (u.user) url = `${url}/login?ref=${u.user.id.slice(0, 8)}`;
    } catch { /* link simples */ }
    try {
      if (navigator.share) { await navigator.share({ title: 'Cinema em Casa', text: TEXTO, url }); return; }
    } catch { return; } // cancelou
    try { await navigator.clipboard.writeText(`${TEXTO} ${url}`); setMsg('Convite copiado! Cole no WhatsApp ou onde quiser.'); }
    catch { setMsg(`${TEXTO} ${url}`); }
    setTimeout(() => setMsg(''), 6000);
  };
  return (
    <div className="mt-6 flex flex-col items-center gap-2">
      <button type="button" onClick={convidar} className="focusable inline-flex items-center gap-2 rounded-full border border-[#E8C97A]/60 text-[#E8C97A] hover:bg-[#E8C97A] hover:text-black transition px-6 py-2.5 text-[0.9375rem] font-semibold">
        <i className="ti ti-user-plus" aria-hidden="true" /> Convidar alguém
      </button>
      {msg && <p className="text-[0.8125rem] text-white/70 max-w-[22rem] text-center break-words" aria-live="polite">{msg}</p>}
    </div>
  );
}
