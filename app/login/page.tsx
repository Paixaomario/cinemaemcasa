'use client';

import { segundosDeEspera, registrarFalha, zerarTentativas, textoEspera } from '@/lib/tentativas';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';
import { Logo } from '@/components/Logo';
import { LoginTV } from '@/components/LoginTV';
import { LoginFundo } from '@/components/LoginFundo';

// Agente de Usuário: entrar ou criar conta (sem confirmação de e-mail).
export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [criando, setCriando] = useState(false);
  const router = useRouter();

  const [aviso, setAviso] = useState('');
  const [manter, setManter] = useState(true);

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
        if (res.status === 503) {
          // Sem a chave de servidor: cria pelo próprio Supabase (funciona sem
          // e-mail de confirmação se "Confirm email" estiver desligado lá).
          const { data: novo, error: erroNovo } = await supabaseBrowser.auth.signUp({ email, password: senha });
          if (erroNovo) {
            setErro(/registered|already/i.test(erroNovo.message) ? 'Este e-mail já tem conta. Use "Entrar".' : 'Não foi possível criar a conta.');
            setCarregando(false);
            return;
          }
          if (!novo.session) {
            setAviso('Conta criada. Confirme pelo e-mail enviado para poder entrar.');
            setCarregando(false);
            return;
          }
        } else if (!res.ok) {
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

    const espera = segundosDeEspera('login');
    if (espera > 0) {
      setErro(`Muitas tentativas. Aguarde ${textoEspera(espera)} para tentar de novo.`);
      setCarregando(false);
      return;
    }
    const { error } = await supabaseBrowser.auth.signInWithPassword({
      email,
      password: senha
    });
    setCarregando(false);
    if (error) {
      fetch('/api/tentativa-falha', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }) }).catch(() => {});
      const w = registrarFalha('login');
      setErro(w ? `Usuário ou senha incorretos. Aguarde ${textoEspera(w)} para tentar de novo.` : 'Usuário ou senha incorretos.');
      return;
    }
    zerarTentativas('login');
    try {
      // "Manter conectado": marcado = a sessão dura meses; desmarcado = termina ao fechar o navegador
      localStorage.setItem('manter_logado', manter ? '1' : '0');
      sessionStorage.setItem('sessao_ativa', '1');
    } catch {
      // ignora
    }
    const prox = new URLSearchParams(window.location.search).get('proximo');
    router.push(prox && prox.startsWith('/vincular') ? prox : '/perfil');
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-5">
      <LoginFundo />
      <form onSubmit={entrar} className="relative z-10 w-full max-w-[320px] flex flex-col items-center bg-black/70 backdrop-blur-sm rounded-card px-6 py-8">
        <Logo width={160} className="mb-6" />
        <p className="text-[0.6875rem] text-textmuted tracking-widest mb-4">{criando ? 'CRIAR CONTA' : 'ENTRAR'}</p>

        <input
          type="email"
          required
          placeholder="e-mail"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full bg-card border border-border rounded-card px-3 py-2.5 text-sm text-white mb-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        />
        <input
          type="password"
          autoComplete={criando ? 'new-password' : 'current-password'}
          required
          placeholder={criando ? 'senha (mín. 6 caracteres)' : 'senha'}
          minLength={criando ? 6 : undefined}
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          className="w-full bg-card border border-border rounded-card px-3 py-2.5 text-sm text-white mb-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        />

        <label className="flex items-center gap-2 self-start mb-4 text-[0.8125rem] text-white/80 cursor-pointer">
          <input
            type="checkbox"
            checked={manter}
            onChange={(e) => setManter(e.target.checked)}
            className="w-4 h-4 accent-[#E8C97A]"
          />
          Manter conectado
        </label>

        {erro && <p className="text-[0.75rem] text-red-400 mb-3">{erro}</p>}
        {aviso && <p className="text-[0.75rem] text-gold mb-3 text-center">{aviso}</p>}

        <button
          type="submit"
          disabled={carregando}
          className="focusable w-full bg-accent text-white text-sm font-medium rounded-card py-2.5 disabled:opacity-60"
        >
          {carregando ? 'Aguarde...' : criando ? 'Criar conta' : 'Entrar'}
        </button>
        {!criando && <LoginTV />}
        {!criando && (
          <button type="button" onClick={esqueciSenha} className="focusable mt-3 text-[0.75rem] text-white/70">
            Esqueci a senha
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setCriando((v) => !v);
            setErro('');
          }}
          className="focusable mt-4 text-[0.8125rem] text-gold"
        >
          {criando ? 'Já tenho conta — entrar' : 'Não tenho conta — criar'}
        </button>
      </form>
    </div>
  );
}
