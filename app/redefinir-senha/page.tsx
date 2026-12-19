'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';
import { Logo } from '@/components/Logo';

// Destino do link "Esqueci a senha" enviado por e-mail. O Supabase
// entrega uma sessão temporária de recuperação; aqui o usuário escolhe
// a nova senha.
export default function RedefinirSenhaPage() {
  const [senha, setSenha] = useState('');
  const [pronto, setPronto] = useState(false);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const { data } = supabaseBrowser.auth.onAuthStateChange((evento) => {
      if (evento === 'PASSWORD_RECOVERY' || evento === 'SIGNED_IN') setPronto(true);
    });
    supabaseBrowser.auth.getSession().then(({ data: d }) => {
      if (d.session) setPronto(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro('');
    if (senha.length < 6) {
      setErro('A senha precisa ter pelo menos 6 caracteres.');
      return;
    }
    const { error } = await supabaseBrowser.auth.updateUser({ password: senha });
    if (error) {
      setErro('Não foi possível salvar. Peça um novo link em "Esqueci a senha".');
      return;
    }
    setOk(true);
    setTimeout(() => router.push('/perfil'), 1500);
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-5">
      <form onSubmit={salvar} className="w-full max-w-[280px] flex flex-col items-center">
        <Logo width={160} className="mb-6" />
        <p className="text-[0.6875rem] text-textmuted tracking-widest mb-4">NOVA SENHA</p>
        {!pronto && !ok && (
          <p className="text-[0.75rem] text-white/70 text-center mb-3">
            Abra esta página pelo link enviado ao seu e-mail.
          </p>
        )}
        <input
          type="password"
          required
          minLength={6}
          placeholder="nova senha (mín. 6 caracteres)"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          className="w-full bg-card border border-border rounded-card px-3 py-2.5 text-sm text-white mb-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        />
        {erro && <p className="text-[0.75rem] text-red-400 mb-3 text-center">{erro}</p>}
        {ok && <p className="text-[0.75rem] text-gold mb-3">Senha alterada! Entrando…</p>}
        <button
          type="submit"
          disabled={!pronto || ok}
          className="focusable w-full bg-accent text-white text-sm font-medium rounded-card py-2.5 disabled:opacity-60"
        >
          Salvar nova senha
        </button>
      </form>
    </div>
  );
}
