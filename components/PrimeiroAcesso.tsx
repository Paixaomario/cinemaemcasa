'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AtivarAvisos } from '@/components/AtivarAvisos';
import { supabaseBrowser } from '@/lib/supabase/client';
import { useTravarFundo } from '@/hooks/useTravarFundo';

const CHAVE = 'cec-primeiro-acesso';

// Boas-vindas na primeira vez (uma só): 1) escolher perfil, 2) instalar o app, 3) ligar os avisos. Nunca aparece na TV.
export function PrimeiroAcesso() {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  useTravarFundo(aberto, caixa);
  useEffect(() => {
    (async () => {
      try {
        if (document.documentElement.hasAttribute('data-tv')) return;
        if (localStorage.getItem(CHAVE)) return;
        // só para contas NOVAS (criadas nos últimos 3 dias)
        const { data: u } = await supabaseBrowser.auth.getUser();
        const criada = u.user?.created_at ? new Date(u.user.created_at).getTime() : 0;
        if (!criada || Date.now() - criada > 3 * 86_400_000) { localStorage.setItem(CHAVE, '1'); return; }
        setAberto(true);
      } catch { /* sem armazenamento: não mostra */ }
    })();
  }, []);
  const fechar = () => { try { localStorage.setItem(CHAVE, '1'); } catch { /* ok */ } setAberto(false); };
  if (!aberto) return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Bem-vindo" className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
      <div ref={caixa} className="relative w-full max-w-[26rem] rounded-2xl border border-[#E8C97A]/40 bg-[#0b0b0b] p-6 text-center">
        <button type="button" onClick={fechar} aria-label="Fechar" className="focusable absolute top-3 right-3 w-8 h-8 rounded-full text-white/70 hover:text-white hover:bg-white/10 text-xl leading-none">×</button>
        <h2 className="text-xl font-semibold text-[#E8C97A] mb-1">Bem-vindo ao Cinema em Casa</h2>
        <p className="text-sm text-white/70 mb-4">Três passos rápidos para aproveitar melhor:</p>
        <ol className="text-left text-sm text-white/85 space-y-3 mb-5">
          <li><b className="text-[#E8C97A]">1.</b> Escolha ou crie o seu perfil logo abaixo — cada pessoa tem sua lista e seu histórico.</li>
          <li>
            <b className="text-[#E8C97A]">2.</b> Instale o app no aparelho para abrir como um aplicativo.
            <button type="button" onClick={() => { window.dispatchEvent(new Event('cec-instalar')); fechar(); }} className="focusable block mt-1 rounded-full border border-[#E8C97A]/60 text-[#E8C97A] px-4 py-1.5 text-[0.8125rem] font-semibold">Instalar o app</button>
          </li>
          <li><b className="text-[#E8C97A]">3.</b> Ligue os avisos para saber quando chegar filme novo.<div className="mt-1"><AtivarAvisos /></div></li>
        </ol>
        <button type="button" onClick={fechar} autoFocus className="focusable w-full rounded-full bg-[#E8C97A] text-black font-semibold py-2.5">Começar</button>
      </div>
    </div>,
    document.body
  );
}
