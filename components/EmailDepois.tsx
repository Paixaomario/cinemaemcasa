'use client';

import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

// Contas criadas só com usuário têm e-mail interno (...@usuario.cinemaemcasa.app): aqui dá para trocar por um e-mail real.
export function EmailDepois() {
  const [precisa, setPrecisa] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    supabaseBrowser.auth.getUser().then(({ data }) => {
      if (/@usuario\.cinemaemcasa\.app$/i.test(data.user?.email || '')) setPrecisa(true);
    }).catch(() => undefined);
  }, []);
  if (!precisa && !ok) return null;

  const salvar = async () => {
    setMsg(''); setSalvando(true);
    try {
      const { data: s } = await supabaseBrowser.auth.getSession();
      const res = await fetch('/api/email', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.session?.access_token || ''}` }, body: JSON.stringify({ email, senha }) });
      const j = await res.json().catch(() => ({}));
      if (res.ok) { setOk(true); setMsg('Pronto! Agora você também pode recuperar a senha por e-mail.'); setAberto(false); }
      else setMsg(j.erro || 'Não foi possível salvar.');
    } catch { setMsg('Sem conexão. Tente de novo.'); }
    setSalvando(false);
  };

  return (
    <div className="mt-4 flex flex-col items-center gap-2 text-center">
      {ok ? null : !aberto ? (
        <button type="button" onClick={() => setAberto(true)} className="focusable text-[0.8125rem] text-[#E8C97A] underline underline-offset-2">
          Adicionar e-mail para recuperar a senha
        </button>
      ) : (
        <div className="w-full max-w-[22rem] flex flex-col gap-2">
          <input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Seu e-mail" className="focusable bg-black border border-border rounded-card px-3 py-2 text-[0.9rem] text-white" />
          <input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="Sua senha atual" className="focusable bg-black border border-border rounded-card px-3 py-2 text-[0.9rem] text-white" />
          <button type="button" disabled={salvando || !email.includes('@') || senha.length < 6} onClick={salvar} className="focusable rounded-full bg-[#E8C97A] text-black font-semibold py-2 disabled:opacity-50">{salvando ? 'Salvando…' : 'Salvar e-mail'}</button>
        </div>
      )}
      {msg && <p className={`text-[0.8125rem] ${ok ? 'text-green-400' : 'text-red-400'} max-w-[22rem]`} aria-live="polite">{msg}</p>}
    </div>
  );
}
