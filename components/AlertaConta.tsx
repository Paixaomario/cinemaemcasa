'use client';

import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

interface Alerta { id: string; quantidade: number; criado_em: string }

// Pop-up de segurança: aparece no aparelho em uso quando alguém errou a senha desta conta várias vezes.
export function AlertaConta() {
  const [alerta, setAlerta] = useState<Alerta | null>(null);

  useEffect(() => {
    let vivo = true;
    const checar = async () => {
      if (document.visibilityState === 'hidden') return;
      const { data: u } = await supabaseBrowser.auth.getUser();
      if (!u.user) return;
      const { data } = await supabaseBrowser.from('alertas_conta').select('id,quantidade,criado_em').eq('lido', false).order('criado_em', { ascending: false }).limit(1);
      if (vivo && data && data[0]) setAlerta(data[0] as Alerta);
    };
    checar();
    const t = setInterval(checar, 120_000);
    document.addEventListener('visibilitychange', checar);
    return () => { vivo = false; clearInterval(t); document.removeEventListener('visibilitychange', checar); };
  }, []);

  const marcar = async (trocarSenha: boolean) => {
    if (!alerta) return;
    await supabaseBrowser.from('alertas_conta').update({ lido: true }).eq('id', alerta.id);
    setAlerta(null);
    if (trocarSenha) window.location.href = '/redefinir-senha';
  };
  if (!alerta) return null;
  const hora = new Date(alerta.criado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="alerta-conta-t" className="fixed inset-0 z-[500] bg-black/80 flex items-center justify-center p-5">
      <div className="max-w-md w-full bg-[#0d0d0d] border border-gold/60 rounded-xl p-6 text-center">
        <p className="text-[2rem] mb-1" aria-hidden="true">🔐</p>
        <h2 id="alerta-conta-t" className="text-[1.25rem] font-bold text-white mb-2">Tentativas de entrada na sua conta</h2>
        <p className="text-white/80 text-[0.9375rem] mb-5">Alguém errou a senha desta conta {alerta.quantidade} vezes ({hora}). Se não foi você, troque a senha agora.</p>
        <div className="flex flex-col gap-2">
          <button autoFocus onClick={() => marcar(true)} className="focusable bg-gold text-black font-bold rounded-card py-2.5">Não fui eu — trocar senha</button>
          <button onClick={() => marcar(false)} className="focusable bg-white/10 text-white rounded-card py-2.5">Fui eu</button>
        </div>
      </div>
    </div>
  );
}
