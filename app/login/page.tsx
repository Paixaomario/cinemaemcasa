'use client';

import { segundosDeEspera, registrarFalha, zerarTentativas, textoEspera } from '@/lib/tentativas';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';
import { Logo } from '@/components/Logo';
import { LoginTV } from '@/components/LoginTV';
import { LoginFundo } from '@/components/LoginFundo';
import { LoginDiagnostico } from '@/components/LoginDiagnostico';
import { ehEmail, erroDeUsuario, normalizarUsuario } from '@/lib/usuario';

type Estado = 'parado' | 'entrando' | 'ok';

function forcaSenha(s: string): { nivel: number; texto: string } {
  let n = 0;
  if (s.length >= 6) n++;
  if (s.length >= 10) n++;
  if (/[A-Z]/.test(s) && /[a-z]/.test(s)) n++;
  if (/\d/.test(s) && /[^A-Za-z0-9]/.test(s)) n++;
  return { nivel: Math.min(n, 4), texto: ['Muito curta', 'Fraca', 'Razoável', 'Boa', 'Forte'][s.length < 6 ? 0 : Math.max(1, Math.min(n, 4))] };
}

// Tela de entrada: entrar (usuário OU e-mail) ou criar conta. Entra SOZINHA assim que usuário e senha são digitados
// (o botão continua valendo para tentar de novo). Sem confirmação de e-mail.
export default function LoginPage() {
  const router = useRouter();
  const [identificador, setIdentificador] = useState('');
  const [senha, setSenha] = useState('');
  const [verSenha, setVerSenha] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [dica, setDica] = useState('');
  const [estado, setEstado] = useState<Estado>('parado');
  const [criando, setCriando] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [manter, setManter] = useState(true);
  const [disponivel, setDisponivel] = useState<null | boolean>(null);
  const ultimaAuto = useRef('');
  const ocupado = estado !== 'parado';

  const id = identificador.trim();
  const porEmail = id.includes('@');
  const motivoUsuario = !porEmail && id ? erroDeUsuario(id) : null;
  const idValido = porEmail ? ehEmail(id) : !!id && !motivoUsuario;

  // Disponibilidade do usuário (só ao criar conta, sem @)
  useEffect(() => {
    setDisponivel(null);
    if (!criando || porEmail || !id || motivoUsuario) return;
    const t = setTimeout(async () => {
      try {
        const { data } = await supabaseBrowser.rpc('usuario_disponivel', { p_usuario: normalizarUsuario(id) });
        if (typeof data === 'boolean') setDisponivel(data);
      } catch { /* sem verificação */ }
    }, 450);
    return () => clearTimeout(t);
  }, [criando, id, porEmail, motivoUsuario]);

  useEffect(() => {
    try {
      const r = (new URLSearchParams(window.location.search).get('ref') || '').toLowerCase();
      if (/^[0-9a-f]{8}$/.test(r)) localStorage.setItem('cec-ref', r);
      // vindo da página de apresentação ("Tenho um código") ou de um link de convite com o código
      const q = new URLSearchParams(window.location.search);
      const c = (q.get('codigo') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      if (c) setCodigo(c);
      if (q.get('criar') === '1' || c) setCriando(true);
    } catch { /* ok */ }
  }, []);

  const concluir = () => {
    try {
      localStorage.setItem('manter_logado', manter ? '1' : '0');
      sessionStorage.setItem('sessao_ativa', '1');
    } catch { /* ignora */ }
    setEstado('ok');
    const prox = new URLSearchParams(window.location.search).get('proximo');
    // convite de um filme/série: guarda o destino; a escolha de perfil leva até ele
    if (prox && /^\/(filmes|series)\/\d+\/?$/.test(prox)) { try { sessionStorage.setItem('cec-destino', prox); } catch { /* ok */ } }
    setTimeout(() => router.push(prox && prox.startsWith('/vincular') ? prox : '/perfil'), 650);
  };

  /** Tenta entrar. `silencioso` = tentativa automática: não conta como erro de senha nem mostra aviso vermelho. */
  const autenticar = async (silencioso: boolean): Promise<boolean> => {
    setEstado('entrando');
    let falhou = false;
    try {
      if (porEmail) {
        const { error } = await supabaseBrowser.auth.signInWithPassword({ email: id.toLowerCase(), password: senha });
        falhou = !!error;
      } else {
        const r = await fetch('/api/entrar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ usuario: id, senha }) });
        const d = await r.json().catch(() => ({}));
        if (r.status === 503 || r.status === 429) { setEstado('parado'); setErro(d.erro || 'Tente de novo em instantes.'); return false; }
        if (!r.ok || !d.access_token) falhou = true;
        else {
          const { error } = await supabaseBrowser.auth.setSession({ access_token: d.access_token, refresh_token: d.refresh_token });
          falhou = !!error;
        }
      }
    } catch {
      setEstado('parado');
      setErro('Sem conexão. Verifique a internet e tente de novo.');
      return false;
    }
    if (falhou) {
      setEstado('parado');
      if (silencioso) { setDica('Não conseguimos entrar com esses dados. Confira e toque em Entrar.'); return false; }
      if (porEmail) fetch('/api/tentativa-falha', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: id }) }).catch(() => {});
      const w = registrarFalha('login');
      setErro(w ? `Usuário ou senha incorretos. Aguarde ${textoEspera(w)} para tentar de novo.` : 'Usuário ou senha incorretos.');
      return false;
    }
    zerarTentativas('login');
    concluir();
    return true;
  };

  // LOGIN AUTOMÁTICO: usuário/e-mail válido + senha com 6+ caracteres e uma pausa na digitação.
  useEffect(() => {
    if (criando || ocupado || !idValido || senha.length < 6) return;
    const chave = `${id}\n${senha}`;
    if (chave === ultimaAuto.current || segundosDeEspera('login') > 0) return;
    const t = setTimeout(() => {
      ultimaAuto.current = chave;
      setErro(''); setAviso(''); setDica('');
      void autenticar(true);
    }, document.documentElement.hasAttribute('data-tv') ? 2500 : 1100); // TV: digitar com o controle é lento
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, senha, criando, ocupado, idValido]);

  const esqueciSenha = async () => {
    setErro(''); setAviso(''); setDica('');
    if (!porEmail) {
      setErro('Para recuperar a senha, digite seu e-mail no campo acima. Contas criadas só com usuário não têm recuperação por e-mail.');
      return;
    }
    const { error } = await supabaseBrowser.auth.resetPasswordForEmail(id, { redirectTo: `${window.location.origin}/redefinir-senha` });
    if (error) setErro('Não foi possível enviar o e-mail agora. Tente de novo em alguns minutos.');
    else setAviso('Enviamos um link para redefinir a senha. Confira seu e-mail (e o spam).');
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ocupado) return;
    setErro(''); setAviso(''); setDica('');
    if (!idValido) { setErro(porEmail ? 'Digite um e-mail válido.' : motivoUsuario || 'Digite seu usuário ou e-mail.'); return; }

    if (criando) {
      if (senha.length < 6) { setErro('A senha precisa ter pelo menos 6 caracteres.'); return; }
      if (codigo.replace(/[^A-Za-z0-9]/g, '').length < 6) { setErro('Digite o código de convite que você recebeu.'); return; }
      if (!porEmail && disponivel === false) { setErro('Este usuário já existe. Escolha outro.'); return; }
      setEstado('entrando');
      try {
        const res = await fetch('/api/cadastro', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: id, senha, codigo, ref: (() => { try { return localStorage.getItem('cec-ref') || ''; } catch { return ''; } })() }) });
        const dados = await res.json().catch(() => ({}));
        if (res.status === 503) {
          setEstado('parado'); setErro(dados.erro || 'Cadastro indisponível agora. Tente de novo em instantes.'); return;
        } else if (!res.ok) {
          setEstado('parado'); setErro(dados.erro || 'Não foi possível criar a conta.'); return;
        }
      } catch { setEstado('parado'); setErro('Sem conexão. Tente de novo.'); return; }
      ultimaAuto.current = `${id}\n${senha}`;
      await autenticar(false);
      return;
    }

    const espera = segundosDeEspera('login');
    if (espera > 0) { setErro(`Muitas tentativas. Aguarde ${textoEspera(espera)} para tentar de novo.`); return; }
    ultimaAuto.current = `${id}\n${senha}`;
    await autenticar(false);
  };

  const forca = forcaSenha(senha);
  const campo = 'peer w-full bg-white/[.06] border border-white/15 rounded-xl pl-11 pr-4 pt-6 pb-2 text-[1rem] text-white placeholder-transparent transition focus-visible:outline-none focus-visible:border-[#E8C97A] focus-visible:bg-white/[.09] focus-visible:ring-2 focus-visible:ring-[#E8C97A]/40';
  const rotulo = 'pointer-events-none absolute left-11 top-4 text-[1rem] text-white/50 origin-left transition-all duration-200 peer-focus:top-2 peer-focus:text-[0.72rem] peer-focus:text-[#E8C97A] peer-[:not(:placeholder-shown)]:top-2 peer-[:not(:placeholder-shown)]:text-[0.72rem]';

  return (
    <div className="relative min-h-[100dvh] flex items-center justify-center px-5 py-4 sm:py-6 overflow-hidden">
      {/* Telas grandes (TV/projetor/PC): a letra acompanha a ALTURA da tela, então o cartão sempre cabe sem rolagem */}
      <style>{`html[data-tv]{font-size:clamp(11px,1.8vh,19px)}@media (min-width:1024px),(min-aspect-ratio:4/3){html{font-size:clamp(11px,1.8vh,19px)}}`}</style>
      <LoginFundo />
      <LoginDiagnostico />

      <div className="relative z-10 w-full max-w-6xl grid lg:grid-cols-[1.1fr_440px] gap-10 xl:gap-20 items-center">
        {/* Mensagem de marca (telas grandes) */}
        <div className="login-entra hidden lg:block">
          <Logo width={190} className="mb-10 drop-shadow-[0_6px_24px_rgba(232,201,122,.25)]" />
          <h1 className="font-heading font-extrabold text-[3.4rem] xl:text-[4.2rem] leading-[1.05] tracking-tight">
            Seu cinema.<br />
            <span className="bg-gradient-to-r from-[#E8C97A] via-[#F6E3A8] to-[#C9A24B] bg-clip-text text-transparent">Na sua casa.</span>
          </h1>
          <p className="mt-6 text-[1.25rem] text-white/70 max-w-[30rem] leading-relaxed">
            Todo o seu acervo de filmes e séries, em qualquer tela — do celular à TV da sala.
          </p>
          <ul className="mt-8 grid gap-3 text-white/80 text-[1.0625rem]">
            {[['device-tv', 'Smart TV, celular, tablet e computador'], ['player-play', 'Continue de onde parou, em qualquer aparelho'], ['users', 'Um perfil para cada pessoa da família']].map(([ic, tx]) => (
              <li key={ic} className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-full bg-white/10 border border-white/10 flex items-center justify-center text-[#E8C97A]"><i className={`ti ti-${ic}`} aria-hidden="true" /></span>
                {tx}
              </li>
            ))}
          </ul>
        </div>

        {/* Cartão */}
        <form onSubmit={enviar} noValidate className="login-entra-2 relative w-full max-w-[440px] mx-auto rounded-3xl bg-black/55 backdrop-blur-xl border border-white/10 shadow-[0_30px_80px_rgba(0,0,0,.7)] px-6 sm:px-9 py-7 sm:py-8 overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#E8C97A] to-transparent" aria-hidden="true" />
          <div className="lg:hidden flex justify-center mb-6"><Logo width={150} /></div>

          <div role="tablist" aria-label="Entrar ou criar conta" className="grid grid-cols-2 p-1 mb-5 rounded-full bg-white/[.07] border border-white/10">
            {[false, true].map((c) => (
              <button
                key={String(c)} type="button" role="tab" aria-selected={criando === c}
                onClick={() => { setCriando(c); setErro(''); setAviso(''); setDica(''); }}
                className={`focusable rounded-full py-2.5 text-[0.9375rem] font-semibold transition ${criando === c ? 'bg-gradient-to-b from-[#F0D98F] to-[#C9A24B] text-black shadow-[0_4px_18px_rgba(232,201,122,.35)]' : 'text-white/70 hover:text-white'}`}
              >
                {c ? 'Criar conta' : 'Entrar'}
              </button>
            ))}
          </div>

          <h2 className="font-heading font-bold text-[1.5rem] leading-tight">{criando ? 'Crie sua conta' : 'Bem-vindo de volta'}</h2>
          <p className="text-[0.9375rem] text-white/60 mt-1 mb-4">{criando ? 'Crie seu usuário ou digite seu e-mail.' : 'Digite seu usuário ou e-mail e sua senha — a gente entra por você.'}</p>

          <div className="relative mb-3">
            <i className="ti ti-user absolute left-4 top-1/2 -translate-y-1/2 text-[1.25rem] text-white/50" aria-hidden="true" />
            <input
              id="identificador" type="text" inputMode="email" required placeholder="Usuário ou e-mail" autoComplete="username"
              autoCapitalize="none" autoCorrect="off" spellCheck={false} value={identificador} disabled={estado === 'ok'}
              onChange={(e) => { setIdentificador(e.target.value); setDica(''); }}
              className={campo} aria-describedby="ajuda-id"
            />
            <label htmlFor="identificador" className={rotulo}>{criando ? 'Crie seu usuário ou digite seu e-mail' : 'Usuário ou e-mail'}</label>
          </div>
          <p id="ajuda-id" className="min-h-[1.1rem] text-[0.75rem] mb-2 px-1" aria-live="polite">
            {criando && id && !porEmail && (motivoUsuario ? <span className="text-red-400">{motivoUsuario}</span> : disponivel === true ? <span className="text-emerald-400"><i className="ti ti-check" aria-hidden="true" /> @{normalizarUsuario(id)} está disponível</span> : disponivel === false ? <span className="text-red-400">Este usuário já existe. Escolha outro.</span> : <span className="text-white/40">Verificando…</span>)}
            {criando && id && !porEmail && !motivoUsuario && disponivel !== false && <span className="block text-white/40">Sem e-mail não há recuperação de senha por e-mail.</span>}
          </p>

          {criando && (
            <div className="relative mb-3">
              <i className="ti ti-ticket absolute left-4 top-1/2 -translate-y-1/2 text-[1.25rem] text-white/50" aria-hidden="true" />
              <input
                id="codigo" type="text" required placeholder="Código de convite" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
                maxLength={9} value={codigo.length > 4 ? `${codigo.slice(0, 4)}-${codigo.slice(4)}` : codigo} disabled={estado === 'ok'}
                onChange={(e) => { setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)); setErro(''); }}
                className={`${campo} tracking-[0.18em] font-semibold`}
              />
              <label htmlFor="codigo" className={rotulo}>Código de convite</label>
              <p className="text-[0.75rem] text-white/45 mt-1 px-1">O acesso é só por convite. Peça o código a quem administra o Cinema em Casa.</p>
            </div>
          )}

          <div className="relative mb-2">
            <i className="ti ti-lock absolute left-4 top-1/2 -translate-y-1/2 text-[1.25rem] text-white/50" aria-hidden="true" />
            <input
              id="senha" type={verSenha ? 'text' : 'password'} required placeholder="Senha" autoComplete={criando ? 'new-password' : 'current-password'}
              value={senha} disabled={estado === 'ok'} onChange={(e) => { setSenha(e.target.value); setDica(''); }}
              className={`${campo} pr-12`}
            />
            <label htmlFor="senha" className={rotulo}>{criando ? 'Senha (mín. 6 caracteres)' : 'Senha'}</label>
            <button type="button" onClick={() => setVerSenha((v) => !v)} aria-label={verSenha ? 'Esconder senha' : 'Mostrar senha'} className="focusable absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full text-white/60 hover:text-white flex items-center justify-center">
              <i className={`ti ti-eye${verSenha ? '-off' : ''} text-[1.25rem]`} aria-hidden="true" />
            </button>
          </div>

          {criando && senha && (
            <div className="mb-3 px-1" aria-live="polite">
              <div className="flex gap-1.5 mb-1">{[1, 2, 3, 4].map((n) => <span key={n} className={`h-1 flex-1 rounded-full transition-colors ${forca.nivel >= n ? (forca.nivel >= 3 ? 'bg-emerald-400' : forca.nivel === 2 ? 'bg-[#E8C97A]' : 'bg-red-400') : 'bg-white/15'}`} />)}</div>
              <p className="text-[0.75rem] text-white/50">Força da senha: {forca.texto}</p>
            </div>
          )}

          <div className="flex items-center justify-between mt-3 mb-5">
            <label className="flex items-center gap-3 cursor-pointer select-none text-[0.875rem] text-white/80">
              <span className="relative inline-flex">
                <input type="checkbox" checked={manter} onChange={(e) => setManter(e.target.checked)} className="peer sr-only" />
                <span className="w-11 h-6 rounded-full bg-white/20 peer-checked:bg-[#E8C97A] transition peer-focus-visible:ring-2 peer-focus-visible:ring-white" />
                <span className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition peer-checked:translate-x-5 peer-checked:bg-black" />
              </span>
              Manter conectado
            </label>
            {!criando && <button type="button" onClick={esqueciSenha} className="focusable text-[0.8125rem] text-white/60 hover:text-[#E8C97A] rounded px-1">Esqueci a senha</button>}
          </div>

          <div aria-live="polite">
            {erro && <p className="text-[0.8125rem] text-red-400 mb-3 flex gap-2"><i className="ti ti-alert-circle mt-0.5" aria-hidden="true" />{erro}</p>}
            {dica && !erro && <p className="text-[0.8125rem] text-[#E8C97A] mb-3">{dica}</p>}
            {aviso && <p className="text-[0.8125rem] text-[#E8C97A] mb-3">{aviso}</p>}
          </div>

          <button
            type="submit" disabled={ocupado}
            className={`focusable login-botao-brilho relative overflow-hidden w-full rounded-xl py-3.5 text-[1.0625rem] font-bold text-black bg-gradient-to-b from-[#F6E3A8] via-[#E8C97A] to-[#C9A24B] shadow-[0_10px_30px_rgba(232,201,122,.3)] transition active:scale-[.985] hover:brightness-110 disabled:cursor-default ${estado === 'ok' ? 'from-emerald-300 via-emerald-400 to-emerald-500' : ''}`}
          >
            <span className="relative z-10 inline-flex items-center justify-center gap-2">
              {estado === 'entrando' && <span className="w-5 h-5 rounded-full border-2 border-black/30 border-t-black" style={{ animation: 'cecGira .8s linear infinite' }} aria-hidden="true" />}
              {estado === 'ok' && <i className="ti ti-check text-[1.375rem]" style={{ animation: 'cecPop .4s ease both' }} aria-hidden="true" />}
              {estado === 'entrando' ? (criando ? 'Criando…' : 'Entrando…') : estado === 'ok' ? 'Bem-vindo!' : criando ? 'Criar conta e entrar' : 'Entrar'}
            </span>
          </button>

          {!criando && (
            <>
              <div className="flex items-center gap-3 my-5 text-[0.75rem] text-white/35"><span className="h-px flex-1 bg-white/10" />ou<span className="h-px flex-1 bg-white/10" /></div>
              <div className="flex justify-center"><LoginTV /></div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
