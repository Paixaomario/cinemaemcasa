'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';

const LIMITE = Number(process.env.NEXT_PUBLIC_LIMITE_TELAS || 4);

function idAparelho(): string {
  try {
    let id = localStorage.getItem('aparelho_id');
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2));
      localStorage.setItem('aparelho_id', id);
    }
    return id;
  } catch {
    return 'sem-armazenamento';
  }
}

function nomeAparelho(): string {
  const ua = navigator.userAgent;
  if (/webOS|Web0S/i.test(ua)) return 'TV LG';
  if (/Tizen/i.test(ua)) return 'TV Samsung';
  if (/iPhone|iPad/i.test(ua)) return 'iPhone/iPad';
  if (/Android/i.test(ua)) return 'Android';
  return 'Computador';
}

// Limite de telas simultâneas por conta (padrão 4). Cada aparelho avisa que
// está ativo ao abrir e a cada 10 minutos (1 chamada leve). O 5º aparelho a
// abrir enquanto 4 estão ativos é bloqueado com um aviso; quem já estava
// assistindo não é interrompido.
export function LimiteTelas() {
  const pathname = usePathname() || '';
  const livre = ['/login', '/redefinir-senha', '/vincular'].some((p) => pathname.startsWith(p));
  const [bloqueado, setBloqueado] = useState(false);

  useEffect(() => {
    if (livre) return;
    let ativo = true;
    const avisar = async () => {
      const { data: s } = await supabaseBrowser.auth.getSession();
      if (!s.session) return;
      const { data, error } = await supabaseBrowser.rpc('registrar_aparelho', {
        p_aparelho: idAparelho(),
        p_nome: nomeAparelho(),
        p_limite: LIMITE
      });
      if (!ativo || error) return; // sem o SQL instalado: não bloqueia ninguém
      setBloqueado(data === false);
    };
    avisar();
    const id = setInterval(avisar, 10 * 60_000);
    return () => {
      ativo = false;
      clearInterval(id);
    };
  }, [livre]);

  if (!bloqueado || livre) return null;
  return (
    <div className="fixed inset-0 z-[450] bg-black flex flex-col items-center justify-center gap-4 px-6 text-center">
      <i className="ti ti-devices-off text-5xl text-gold" aria-hidden="true" />
      <p className="text-lg font-bold">Limite de telas atingido</p>
      <p className="text-sm text-white/80 max-w-[360px]">
        Sua conta já está sendo usada em {LIMITE} aparelhos ao mesmo tempo. Feche o sistema em outro aparelho e tente de novo.
      </p>
      <div className="flex gap-3">
        <button onClick={() => location.reload()} className="focusable bg-accent text-white rounded-card px-6 py-2.5 text-sm font-medium">
          Tentar de novo
        </button>
        <button
          onClick={async () => {
            await supabaseBrowser.auth.signOut();
            location.assign('/login');
          }}
          className="focusable bg-white/10 border border-border rounded-card px-6 py-2.5 text-sm"
        >
          Sair
        </button>
      </div>
    </div>
  );
}
