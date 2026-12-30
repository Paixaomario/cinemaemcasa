'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';
import { segundosDeEspera, registrarFalha, zerarTentativas, textoEspera } from '@/lib/tentativas';
import { EscalaTextoControle } from '@/components/EscalaTexto';
import { NomeDeUsuario } from '@/components/NomeDeUsuario';
import { ConvidarAmigos } from '@/components/ConvidarAmigos';
import { EmailDepois } from '@/components/EmailDepois';
import { PrimeiroAcesso } from '@/components/PrimeiroAcesso';
import { AvatarHumano, CHAVES_AVATAR } from '@/components/AvatarHumano';
import {
  definirPerfilAtivo,
  hashPin,
  limparPerfilAtivo,
  type PerfilAssistindo
} from '@/lib/perfilAtivo';

const MAX_PERFIS = 5;

// Cada perfil ganha uma cor própria (estável, tirada do nome): aro do avatar e sublinhado do nome.
const CORES_PERFIL = ['#E8C97A', '#5BA3E0', '#E07A8F', '#6FCF97', '#B58AE0', '#F2994A', '#4DD0C8', '#E0D35B'];
function corDoPerfil(chave: string | null | undefined): string {
  let h = 0;
  for (const c of String(chave || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return CORES_PERFIL[h % CORES_PERFIL.length];
}

function Avatar({ perfil, tamanho = 112 }: { perfil: Pick<PerfilAssistindo, 'avatar' | 'nome'> & { foto?: string | null }; tamanho?: number }) {
  if (perfil.foto) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={perfil.foto} alt="" width={tamanho} height={tamanho} className="rounded-md object-cover shrink-0" style={{ width: tamanho, height: tamanho }} />;
  }
  return <AvatarHumano chave={perfil.avatar} tamanho={tamanho} />;
}

// Recorta o centro da foto em quadrado e reduz para 192x192 (≈10 KB): cabe no banco sem gastar armazenamento.
function extrasPerfil(e: Partial<PerfilAssistindo>) {
  return {
    foto: e.foto || null,
    maturidade: e.maturidade === 'adolescente' ? 'adolescente' : 'adulto',
    idioma_legenda: e.idioma_legenda || 'off',
    idioma_audio: e.idioma_audio || 'auto',
    autoplay: e.autoplay !== false,
    limite_minutos: e.infantil && e.limite_minutos ? e.limite_minutos : null,
    // só envia quando usado (exige MELHORIAS-4.sql); nulo apaga o horário
    ...(e.id || e.horario_ate ? { horario_ate: e.infantil && e.horario_ate ? e.horario_ate : null } : {})
  };
}

const selectCls =
  'focusable bg-black border border-border rounded-card px-2 py-1.5 text-[0.8125rem] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold';

function fotoParaPerfil(arquivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      const lado = Math.min(img.width, img.height);
      const c = document.createElement('canvas');
      c.width = c.height = 192;
      c.getContext('2d')!.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 192, 192);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => reject(new Error('imagem'));
    img.src = url;
  });
}

// "Quem está assistindo?" (estilo Netflix): até 5 perfis por conta,
// perfil infantil (só conteúdo livre) e PIN opcional por perfil.
export default function PerfilPage() {
  const router = useRouter();
  // Avatares grandes em telas grandes/TV (leitura a ~3 m de distância).
  const [tamAvatar, setTamAvatar] = useState(112);
  useEffect(() => {
    const calc = () => {
      const tv = document.documentElement.hasAttribute('data-tv');
      const w = window.innerWidth;
      setTamAvatar(tv ? (w >= 1600 ? 240 : 190) : w >= 1600 ? 200 : w >= 1024 ? 150 : 112);
    };
    calc();
    // a marca de TV é colocada logo depois da 1ª renderização
    const t = setTimeout(calc, 600);
    window.addEventListener('resize', calc);
    return () => { window.removeEventListener('resize', calc); clearTimeout(t); };
  }, []);
  const [userId, setUserId] = useState<string | null>(null);
  const [perfis, setPerfis] = useState<PerfilAssistindo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [gerenciando, setGerenciando] = useState(false);
  const [editando, setEditando] = useState<Partial<PerfilAssistindo> | null>(null);
  const [pinNovo, setPinNovo] = useState('');
  const [pedirPin, setPedirPin] = useState<PerfilAssistindo | null>(null);
  const [pinDigitado, setPinDigitado] = useState('');
  const [erro, setErro] = useState('');
  const [semTabela, setSemTabela] = useState(false);
  const [detalheErro, setDetalheErro] = useState('');

  const carregar = async (uid: string) => {
    const { data, error } = await supabaseBrowser
      .from('perfis_assistindo')
      .select('*')
      .eq('user_id', uid)
      .order('criado_em', { ascending: true });
    if (error) {
      setDetalheErro(`${error.code || ''} ${error.message || ''}`.trim());
      setSemTabela(true);
      setCarregando(false);
      return;
    }
    const lista = (data || []) as PerfilAssistindo[];
    setPerfis(lista);
    setCarregando(false);
    if (lista.length === 0) setEditando({ nome: '', avatar: 'p1', infantil: false });
  };

  useEffect(() => {
    (async () => {
      const { data } = await supabaseBrowser.auth.getUser();
      if (!data.user) {
        router.push('/login');
        return;
      }
      setUserId(data.user.id);
      carregar(data.user.id);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [entrando, setEntrando] = useState<PerfilAssistindo | null>(null);

  // Controle remoto: ao abrir a tela (ou trocar entre escolher/editar/PIN) o foco vai ao primeiro botão.
  useEffect(() => {
    if (carregando) return;
    const t = setTimeout(() => {
      const el = document.querySelector<HTMLElement>('main .focusable, main button, main input');
      if (el && (document.activeElement === document.body || !document.activeElement)) el.focus({ preventScroll: true });
    }, 150);
    return () => clearTimeout(t);
  }, [carregando, editando, pedirPin, gerenciando]);
  const entrar = (p: PerfilAssistindo) => {
    definirPerfilAtivo(p);
    setEntrando(p);
    try {
      // faz a tela de abertura (carregamento) aparecer na Home
      sessionStorage.removeItem('splash_exibida');
    } catch {
      // ignora
    }
    // navegação completa: garante o cookie do perfil infantil e a Home nova
    let destino = '/';
    try {
      const d = sessionStorage.getItem('cec-destino');
      if (d && /^\/(filmes|series)\/\d+\/?$/.test(d)) { destino = d; sessionStorage.removeItem('cec-destino'); }
    } catch { /* ok */ }
    setTimeout(() => window.location.assign(destino), 250);
  };

  const escolher = (p: PerfilAssistindo) => {
    if (gerenciando) {
      setPinNovo('');
      setEditando(p);
      return;
    }
    if (p.pin_hash) {
      setPinDigitado('');
      setErro('');
      setPedirPin(p);
    } else entrar(p);
  };

  const conferirPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pedirPin) return;
    const chavePin = `pin-${pedirPin.id}`;
    const espera = segundosDeEspera(chavePin);
    if (espera > 0) { setErro(`Muitas tentativas. Aguarde ${textoEspera(espera)}.`); return; }
    if ((await hashPin(pinDigitado, pedirPin.id)) === pedirPin.pin_hash) { zerarTentativas(chavePin); entrar(pedirPin); }
    else {
      const w = registrarFalha(chavePin);
      setErro(w ? `PIN incorreto. Aguarde ${textoEspera(w)}.` : 'PIN incorreto.');
    }
  };

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !editando) return;
    const nome = (editando.nome || '').trim();
    if (!nome) {
      setErro('Digite um nome.');
      return;
    }
    if (pinNovo && !/^\d{4}$/.test(pinNovo)) {
      setErro('O PIN precisa ter 4 números.');
      return;
    }
    setErro('');

    if (editando.id) {
      const base: Record<string, unknown> = { nome, avatar: editando.avatar, infantil: !!editando.infantil };
      if (pinNovo) base.pin_hash = await hashPin(pinNovo, editando.id);
      const campos = { ...base, ...extrasPerfil(editando) };
      let { error } = await supabaseBrowser.from('perfis_assistindo').update(campos).eq('id', editando.id);
      if (error) {
        // Colunas novas ainda não existem no banco: salva o básico e avisa.
        const r = await supabaseBrowser.from('perfis_assistindo').update(base).eq('id', editando.id);
        if (r.error) return setErro('Não foi possível salvar.');
        return setErro('Nome e avatar salvos, mas foto e preferências precisam do arquivo supabase/MELHORIAS-2.sql rodado no Supabase.');
      }
    } else {
      if (perfis.length >= MAX_PERFIS) return setErro(`No máximo ${MAX_PERFIS} perfis por conta.`);
      let { data, error } = await supabaseBrowser
        .from('perfis_assistindo')
        .insert({ user_id: userId, nome, avatar: editando.avatar || 'p1', infantil: !!editando.infantil, ...extrasPerfil(editando) })
        .select('*')
        .single();
      if (error || !data) {
        const r = await supabaseBrowser
          .from('perfis_assistindo')
          .insert({ user_id: userId, nome, avatar: editando.avatar || 'p1', infantil: !!editando.infantil })
          .select('*')
          .single();
        if (r.error || !r.data) return setErro('Não foi possível criar o perfil.');
        data = r.data;
      }
      if (pinNovo) {
        await supabaseBrowser.from('perfis_assistindo').update({ pin_hash: await hashPin(pinNovo, data.id) }).eq('id', data.id);
      }
    }
    setEditando(null);
    setPinNovo('');
    await carregar(userId);
  };

  const apagar = async () => {
    if (!editando?.id || !userId) return;
    if (perfis.length <= 1) return setErro('A conta precisa ter pelo menos um perfil.');
    if (!window.confirm('Apagar este perfil e o histórico dele?')) return;
    await supabaseBrowser.from('perfis_assistindo').delete().eq('id', editando.id);
    limparPerfilAtivo();
    setEditando(null);
    await carregar(userId);
  };

  const removerPin = async () => {
    if (!editando?.id || !userId) return;
    await supabaseBrowser.from('perfis_assistindo').update({ pin_hash: null }).eq('id', editando.id);
    setEditando(null);
    await carregar(userId);
  };

  const sair = async () => {
    await supabaseBrowser.auth.signOut();
    limparPerfilAtivo();
    router.push('/login');
  };

  if (entrando) {
    // Portal no <body>: a tela "entrando" fica SEMPRE centralizada, mesmo com animações/rolagem na página.
    return createPortal(
      <div style={{ position: 'fixed', left: 0, top: 0, width: '100vw', height: '100vh', zIndex: 500, background: '#000', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1.25rem' }}>
        <Avatar perfil={entrando} tamanho={tamAvatar} />
        <p style={{ fontSize: 'clamp(1.125rem,2vw,2.4rem)' }} className="text-white/90">{entrando.nome}</p>
        <div className="w-[min(60vw,260px)] h-1 bg-white/15 rounded-full overflow-hidden">
          <div className="h-full w-1/2 bg-gold rounded-full animate-pulse" />
        </div>
      </div>,
      document.body
    );
  }

  if (carregando) return null;

  if (semTabela) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center">
        <p className="text-sm text-white/80 max-w-[340px]">
          Não foi possível carregar os perfis. Rode <b>supabase/corrigir-permissoes.sql</b> no SQL Editor e
          recarregue.
        </p>
        {detalheErro && <p className="text-[0.6875rem] text-white/50 mt-3 break-words">Erro: {detalheErro}</p>}
      </div>
    );
  }

  // ---- formulário de criar/editar
  if (editando) {
    return (
      <div className="min-h-screen flex items-center justify-center px-5 py-10">
        <form onSubmit={salvar} className="w-full max-w-[460px] flex flex-col gap-4 bg-white/[0.04] border border-white/10 rounded-2xl p-6 md:p-8">
          <h1 className="text-[1.75rem] md:text-[2.25rem] font-heading font-medium text-center">
            {editando.id ? 'Editar perfil' : perfis.length === 0 ? 'Crie seu perfil' : 'Novo perfil'}
          </h1>
          <div className="flex justify-center">
            <Avatar perfil={{ avatar: editando.avatar || 'p1', nome: editando.nome || '', foto: editando.foto }} />
          </div>
          <div className="flex justify-center gap-3">
            <label className="focusable cursor-pointer bg-white/10 border border-border rounded-card px-4 py-2 text-[0.8125rem] focus-within:ring-2 focus-within:ring-gold">
              <i className="ti ti-photo mr-1.5" aria-hidden="true" />
              Escolher foto da galeria
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    setEditando({ ...editando, foto: await fotoParaPerfil(f) });
                  } catch {
                    setErro('Não foi possível ler essa imagem.');
                  }
                }}
              />
            </label>
            {editando.foto && (
              <button type="button" onClick={() => setEditando({ ...editando, foto: null })} className="focusable text-[0.8125rem] text-white/70 underline">
                Remover foto
              </button>
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {CHAVES_AVATAR.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setEditando({ ...editando, avatar: k, foto: null })}
                className={`focusable rounded-md transition hover:scale-105 ${!editando.foto && editando.avatar === k ? 'ring-2 ring-gold scale-105' : 'opacity-80'}`}
                aria-label={`Avatar ${k}`}
              >
                <Avatar perfil={{ avatar: k, nome: '' }} tamanho={Math.round(tamAvatar * 0.45)} />
              </button>
            ))}
          </div>
          <input
            value={editando.nome || ''}
            onChange={(e) => setEditando({ ...editando, nome: e.target.value })}
            maxLength={20}
            placeholder="Nome do perfil"
            className="w-full bg-card border border-border rounded-card px-3 py-2.5 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
          <label className="flex items-center justify-between text-[0.875rem] bg-card border border-border rounded-card px-3 py-2.5">
            Perfil infantil (só conteúdo livre)
            <input
              type="checkbox"
              checked={!!editando.infantil}
              onChange={(e) => setEditando({ ...editando, infantil: e.target.checked })}
              className="w-5 h-5 accent-[#E8C97A]"
            />
          </label>
          <fieldset className="bg-card border border-border rounded-card px-3 py-2.5 flex flex-col gap-2.5 text-[0.875rem]">
            <legend className="px-1 text-[0.75rem] text-white/60">Preferências deste perfil</legend>
            {!editando.infantil && (
              <label className="flex items-center justify-between gap-3">
                Classificação
                <select
                  value={editando.maturidade || 'adulto'}
                  onChange={(e) => setEditando({ ...editando, maturidade: e.target.value as 'adulto' | 'adolescente' })}
                  className={selectCls}
                >
                  <option value="adulto">Adulto (tudo)</option>
                  <option value="adolescente">Adolescente (sem terror/crime)</option>
                </select>
              </label>
            )}
            <label className="flex items-center justify-between gap-3">
              Legenda padrão
              <select
                value={editando.idioma_legenda || 'off'}
                onChange={(e) => setEditando({ ...editando, idioma_legenda: e.target.value })}
                className={selectCls}
              >
                <option value="off">Desligada</option>
                <option value="pt">Português</option>
                <option value="en">Inglês</option>
                <option value="es">Espanhol</option>
              </select>
            </label>
            <label className="flex items-center justify-between gap-3">
              Áudio padrão
              <select
                value={editando.idioma_audio || 'auto'}
                onChange={(e) => setEditando({ ...editando, idioma_audio: e.target.value })}
                className={selectCls}
              >
                <option value="auto">Original</option>
                <option value="pt">Português</option>
                <option value="en">Inglês</option>
                <option value="es">Espanhol</option>
              </select>
            </label>
            {editando.infantil && (
              <label className="flex items-center justify-between gap-3">
                Só pode assistir até
                <select
                  value={editando.horario_ate || 0}
                  onChange={(e) => setEditando({ ...editando, horario_ate: Number(e.target.value) || null })}
                  className={selectCls}
                >
                  <option value={0}>Qualquer horário</option>
                  {[18, 19, 20, 21, 22].map((h) => <option key={h} value={h}>{h}h</option>)}
                </select>
              </label>
            )}
            {editando.infantil && (
              <label className="flex items-center justify-between gap-3">
                Limite de tela por dia
                <select
                  value={editando.limite_minutos || 0}
                  onChange={(e) => setEditando({ ...editando, limite_minutos: Number(e.target.value) || null })}
                  className={selectCls}
                >
                  <option value={0}>Sem limite</option>
                  <option value={30}>30 minutos</option>
                  <option value={60}>1 hora</option>
                  <option value={90}>1h30</option>
                  <option value={120}>2 horas</option>
                  <option value={180}>3 horas</option>
                </select>
              </label>
            )}
            <label className="flex items-center justify-between gap-3">
              Tocar próximo episódio sozinho
              <input
                type="checkbox"
                checked={editando.autoplay !== false}
                onChange={(e) => setEditando({ ...editando, autoplay: e.target.checked })}
                className="w-5 h-5 accent-[#E8C97A]"
              />
            </label>
          </fieldset>
          <input
            value={pinNovo}
            onChange={(e) => setPinNovo(e.target.value.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric"
            placeholder={editando.pin_hash ? 'Novo PIN de 4 números (opcional)' : 'PIN de 4 números (opcional)'}
            className="w-full bg-card border border-border rounded-card px-3 py-2.5 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
          {erro && <p className="text-[0.75rem] text-red-400 text-center">{erro}</p>}
          <button type="submit" className="focusable bg-white text-black text-[0.9375rem] font-bold tracking-wide rounded-card py-3 hover:bg-gold transition">
            Salvar
          </button>
          {editando.pin_hash && (
            <button type="button" onClick={removerPin} className="focusable text-[0.8125rem] text-white/70">
              Remover PIN
            </button>
          )}
          {editando.id && (
            <button type="button" onClick={apagar} className="focusable text-[0.8125rem] text-red-400">
              Excluir perfil
            </button>
          )}
          {perfis.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setEditando(null);
                setErro('');
              }}
              className="focusable text-[0.8125rem] text-white/70"
            >
              Cancelar
            </button>
          )}
        </form>
      </div>
    );
  }

  // ---- PIN
  if (pedirPin) {
    return (
      <div className="min-h-screen flex items-center justify-center px-5">
        <form onSubmit={conferirPin} className="w-full max-w-[260px] flex flex-col items-center gap-4">
          <Avatar perfil={pedirPin} tamanho={88} />
          <p className="text-[0.875rem]">PIN de {pedirPin.nome}</p>
          <input
            autoFocus
            type="password"
            inputMode="numeric"
            value={pinDigitado}
            onChange={(e) => setPinDigitado(e.target.value.replace(/\D/g, '').slice(0, 4))}
            className="w-32 text-center tracking-[0.5em] bg-card border border-border rounded-card px-3 py-2.5 text-lg text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
          {erro && <p className="text-[0.75rem] text-red-400">{erro}</p>}
          <button type="submit" className="focusable w-full bg-accent text-white text-sm font-medium rounded-card py-2.5">
            Entrar
          </button>
          <button type="button" onClick={() => setPedirPin(null)} className="focusable text-[0.8125rem] text-white/70">
            Voltar
          </button>
        </form>
      </div>
    );
  }

  // ---- Quem está assistindo? (padrão Netflix)
  return (
    <div className="min-h-screen flex flex-col items-center px-5 pt-[8vh] pb-10 bg-black">
      <style>{`@keyframes cecEntra{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}`}</style>
      <h1 className="text-[1.875rem] md:text-[3rem] font-heading font-medium tracking-tight text-center text-white mb-8 md:mb-12" style={{ animation: 'cecEntra .45s ease both' }}>
        {gerenciando ? 'Gerenciar perfis' : 'Quem está assistindo?'}
      </h1>
      <div className="flex flex-wrap justify-center gap-x-5 gap-y-7 md:gap-x-9 max-w-[1400px]">
        {perfis.map((p, i) => (
          <button
            key={p.id}
            onClick={() => escolher(p)}
            style={{ width: tamAvatar, animation: `cecEntra .45s ease ${0.08 * i}s both` }}
            className="group focusable flex flex-col items-center gap-3 rounded-md outline-none"
            aria-label={gerenciando ? `Editar perfil ${p.nome}` : `Entrar como ${p.nome}`}
          >
            <div style={{ boxShadow: `0 0 0 3px ${corDoPerfil(p.id || p.nome)}99` }} className="relative rounded-full overflow-hidden ring-2 ring-transparent transition duration-200 group-hover:scale-110 group-focus:scale-110 group-hover:shadow-[0_0_34px_rgba(232,201,122,0.5)] group-focus:shadow-[0_0_34px_rgba(232,201,122,0.5)] group-hover:ring-white group-focus-visible:ring-white group-focus:ring-white group-hover:scale-[1.06] group-focus:scale-[1.06] group-active:scale-95">
              <Avatar perfil={p as any} tamanho={tamAvatar} />
              {p.pin_hash && !gerenciando && (
                <span className="absolute bottom-1.5 right-1.5 w-7 h-7 rounded-full bg-black/70 flex items-center justify-center text-[0.875rem]" aria-label="Protegido por PIN">🔒</span>
              )}
              {p.infantil && (
                <span className="absolute top-1.5 left-1.5 rounded bg-gold text-black text-[0.6875rem] font-bold px-1.5 py-0.5 tracking-wide">KIDS</span>
              )}
              {gerenciando && (
                <span className="absolute inset-0 bg-black/60 flex items-center justify-center">
                  <span className="w-[clamp(2.5rem,35%,4rem)] aspect-square rounded-full border-2 border-white flex items-center justify-center text-white">
                    <svg viewBox="0 0 24 24" fill="currentColor" className="w-1/2 h-1/2" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" /></svg>
                  </span>
                </span>
              )}
            </div>
            <span className="text-[1.0625rem] md:text-[1.375rem] text-white/60 transition group-hover:text-white group-focus:text-white truncate max-w-full pb-0.5" style={{ borderBottom: `2px solid ${corDoPerfil(p.id || p.nome)}88` }}>{p.nome}</span>
          </button>
        ))}
        {perfis.length < MAX_PERFIS && (
          <button
            onClick={() => {
              setPinNovo('');
              setEditando({ nome: '', avatar: 'p1', infantil: false });
            }}
            style={{ width: tamAvatar, animation: `cecEntra .45s ease ${0.08 * perfis.length}s both` }}
            className="group focusable flex flex-col items-center gap-3 rounded-md outline-none"
            aria-label="Adicionar perfil"
          >
            <div style={{ width: tamAvatar, height: tamAvatar }} className="rounded-md bg-white/5 ring-2 ring-transparent transition duration-200 group-hover:ring-white group-focus:ring-white group-hover:scale-[1.06] group-focus:scale-[1.06] flex items-center justify-center">
              <span className="w-1/3 aspect-square rounded-full bg-white/70 text-black flex items-center justify-center text-[2.25rem] leading-none pb-1 transition group-hover:bg-white">+</span>
            </div>
            <span className="text-[1.0625rem] md:text-[1.375rem] text-white/60 transition group-hover:text-white group-focus:text-white">Adicionar perfil</span>
          </button>
        )}
      </div>
      <div className="flex flex-wrap justify-center items-center gap-4 mt-12 md:mt-16">
        <button
          onClick={() => setGerenciando((v) => !v)}
          className={`focusable text-[0.9375rem] md:text-[1.0625rem] tracking-[0.15em] uppercase px-7 py-2.5 border transition ${gerenciando ? 'bg-white text-black border-white font-bold' : 'border-white/50 text-white/70 hover:border-white hover:text-white'}`}
        >
          {gerenciando ? 'Concluído' : 'Gerenciar perfis'}
        </button>
        <button onClick={sair} className="focusable text-[0.875rem] text-white/50 hover:text-white px-3 py-2">
          Sair da conta
        </button>
      </div>
      <div className="flex flex-col items-center gap-2 mt-8 text-[0.9375rem]">
        <a href="/juntos" className="focusable text-white/60 hover:text-gold">Assistir juntos: combinar listas de dois perfis</a>
        <a href="/votar" className="focusable text-white/60 hover:text-gold">O que assistir hoje? Votação entre os perfis</a>
        <button onClick={() => window.dispatchEvent(new Event('cec-instalar'))} className="focusable text-white/60 hover:text-gold">Instalar como aplicativo</button>
      </div>
      <ConvidarAmigos />
      <NomeDeUsuario />
      <EmailDepois />
      <PrimeiroAcesso />
      <div className="mt-6"><EscalaTextoControle /></div>
    </div>
  );
}
