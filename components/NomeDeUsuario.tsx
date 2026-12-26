'use client';

import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { erroDeUsuario, normalizarUsuario } from '@/lib/usuario';

// Na tela de perfis: define o nome de usuário da conta (para entrar só com usuário + senha, sem digitar e-mail).
export function NomeDeUsuario() {
  const [atual, setAtual] = useState<string | null>(null);
  const [valor, setValor] = useState('');
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const { data: u } = await supabaseBrowser.auth.getUser();
        if (!u.user) return;
        const { data } = await supabaseBrowser.from('profiles').select('username').eq('id', u.user.id).maybeSingle();
        setAtual(data?.username ?? '');
        setValor(data?.username ?? '');
      } catch { /* ok */ }
    })();
  }, []);

  if (atual === null) return null;

  const salvar = async () => {
    setMsg(''); setOk(false);
    const motivo = erroDeUsuario(valor);
    if (motivo) { setMsg(motivo); return; }
    setSalvando(true);
    try {
      const { data: s } = await supabaseBrowser.auth.getSession();
      const r = await fetch('/api/usuario', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${s.session?.access_token || ''}` }, body: JSON.stringify({ usuario: valor }) });
      const d = await r.json();
      if (!r.ok) setMsg(d.erro || 'Não foi possível salvar.');
      else { setAtual(d.usuario); setValor(d.usuario); setOk(true); setMsg('Pronto! Agora você pode entrar com este usuário e sua senha.'); }
    } catch { setMsg('Sem conexão. Tente de novo.'); }
    setSalvando(false);
  };

  return (
    <div className="mt-6 flex flex-col items-center gap-2 text-[0.9375rem]">
      <button type="button" onClick={() => setAberto((v) => !v)} className="focusable text-white/60 hover:text-gold">
        {atual ? `Seu usuário: @${atual} (alterar)` : 'Criar nome de usuário para entrar mais rápido'}
      </button>
      {aberto && (
        <div className="flex flex-col items-center gap-2 w-[min(90vw,20rem)]">
          <input
            value={valor}
            onChange={(e) => setValor(normalizarUsuario(e.target.value))}
            placeholder="seu.usuario"
            autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={20}
            className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2.5 text-white placeholder:text-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
          <button type="button" onClick={salvar} disabled={salvando || !valor || valor === atual} className="focusable bg-white text-black font-bold rounded-lg px-6 py-2 disabled:opacity-40">
            {salvando ? 'Salvando…' : 'Salvar usuário'}
          </button>
          {msg && <p className={`text-[0.8125rem] text-center ${ok ? 'text-gold' : 'text-red-400'}`}>{msg}</p>}
        </div>
      )}
    </div>
  );
}
