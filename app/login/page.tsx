'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';
import { Logo } from '@/components/Logo';

// Agente de Usuário: entrar ou criar conta (sem confirmação de e-mail).
export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [criando, setCriando] = useState(false);
  const router = useRouter();

  const [aviso, setAviso] = useState('');

  const esqueciSenha = async () => {
    setErro('');
    setAviso('');
    if (!email) {
      setErro('Digite seu e-mail acima e toque em "Esqueci a senha".');
      return;
    }
    const { error } = await supabaseBrowser.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/redefinir-senha`
    });
    if (error) setErro('Não foi possível enviar o e-mail agora. Tente de novo em alguns minutos.');
    else setAviso('Enviamos um link para redefinir a senha. Confira seu e-mail (e o spam).');
  };

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro('');
    setCarregando(true);

    if (criando) {
      // Cria a conta já confirmada (sem e-mail de confirmação).
      try {
        const res = await fetch('/api/cadastro', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, senha })
        });
        const dados = await res.json();
        if (!res.ok) {
          setErro(dados.erro || 'Não foi possível criar a conta.');
          setCarregando(false);
          return;
        }
      } catch {
        setErro('Sem conexão. Tente de novo.');
        setCarregando(false);
        return;
      }
    }

    const { error } = await supabaseBrowser.auth.signInWithPassword({
      email,
      password: senha
    });
    setCarregando(false);
    if (error) {
      setErro('Usuário ou senha incorretos.');
      return;
    }
    router.push('/perfil');
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-5">
      <form onSubmit={entrar} className="w-full max-w-[280px] flex flex-col items-center">
        <Logo width={160} className="mb-6" />
        <p className="text-[11px] text-textmuted tracking-widest mb-4">{criando ? 'CRIAR CONTA' : 'ENTRAR'}</p>

        <input
          type="email"
          required
          placeholder="e-mail"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full bg-card border border-border rounded-card px-3 py-2.5 text-sm text-white mb-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        />
        <input
          type="password"
          required
          placeholder={criando ? 'senha (mín. 6 caracteres)' : 'senha'}
          minLength={criando ? 6 : undefined}
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          className="w-full bg-card border border-border rounded-card px-3 py-2.5 text-sm text-white mb-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        />

        {erro && <p className="text-[12px] text-red-400 mb-3">{erro}</p>}
        {aviso && <p className="text-[12px] text-gold mb-3 text-center">{aviso}</p>}

        <button
          type="submit"
          disabled={carregando}
          className="focusable w-full bg-accent text-white text-sm font-medium rounded-card py-2.5 disabled:opacity-60"
        >
          {carregando ? 'Aguarde...' : criando ? 'Criar conta' : 'Entrar'}
        </button>
        {!criando && (
          <button type="button" onClick={esqueciSenha} className="focusable mt-3 text-[12px] text-white/70">
            Esqueci a senha
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setCriando((v) => !v);
            setErro('');
          }}
          className="focusable mt-4 text-[13px] text-gold"
        >
          {criando ? 'Já tenho conta — entrar' : 'Não tenho conta — criar'}
        </button>
      </form>
    </div>
  );
}
