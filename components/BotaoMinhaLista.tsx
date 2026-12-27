'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { perfilIdAtual } from '@/lib/perfilAtivo';
import { supabaseBrowser } from '@/lib/supabase/client';

interface Props {
  contentId: number;
  contentType: 'movie' | 'series';
}

// Agente de Minha Lista: o botão existia só visualmente, sem nenhuma
// ação — agora salva/remove de verdade na tabela `favorites`
// (usando `content_id` + `content_type`, os campos que a leitura de
// /minha-lista já espera).
export function BotaoMinhaLista({ contentId, contentType }: Props) {
  const [userId, setUserId] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(false);
  const [festa, setFesta] = useState(0);
  const router = useRouter();

  useEffect(() => {
    (async () => {
      const { data } = await supabaseBrowser.auth.getUser();
      const uid = data.user?.id || null;
      setUserId(uid);
      if (!uid) return;

      const { data: existente } = await supabaseBrowser
        .from('lista_perfil')
        .select('id')
        .eq('user_id', uid)
        .eq('perfil_id', perfilIdAtual())
        .eq('content_id', contentId)
        .eq('content_type', contentType)
        .maybeSingle();
      setSalvo(!!existente);
    })();
  }, [contentId, contentType]);

  const alternar = async () => {
    if (!userId) {
      router.push('/login');
      return;
    }
    setCarregando(true);
    setErro(false);

    // CORREÇÃO IMPORTANTE: antes, o resultado da gravação nunca era
    // checado — o botão sempre mostrava "salvo" mesmo quando o
    // Supabase recusava a operação (por RLS, por exemplo), fazendo
    // parecer que funcionou quando na verdade não gravou nada.
    if (salvo) {
      const { error } = await supabaseBrowser
        .from('lista_perfil')
        .delete()
        .eq('user_id', userId)
        .eq('perfil_id', perfilIdAtual())
        .eq('content_id', contentId)
        .eq('content_type', contentType);
      if (error) setErro(true);
      else setSalvo(false);
    } else {
      const { error } = await supabaseBrowser.from('lista_perfil').insert({
        user_id: userId,
        perfil_id: perfilIdAtual(),
        content_id: contentId,
        content_type: contentType
      });
      if (error) setErro(true);
      else { setSalvo(true); setFesta((n) => n + 1); }
    }
    setCarregando(false);
  };

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        onClick={alternar}
        disabled={carregando}
        className="focusable bg-white/10 border border-border text-white text-[clamp(1rem,1.3vw,1.6rem)] px-[clamp(1.2rem,1.8vw,2.4rem)] py-[clamp(0.6rem,0.9vw,1.2rem)] font-medium rounded-card disabled:opacity-60"
      >
        <span className="relative inline-block mr-2" key={festa}>
          <i className={`ti ${salvo ? 'ti-check' : 'ti-plus'} ${festa ? 'pulso' : ''} inline-block`} aria-hidden="true" />
          {festa > 0 && [0, 1, 2, 3, 4, 5].map((k) => (
            <span key={k} className="faisca" style={{ ['--fx' as any]: `${Math.round(Math.cos(k * 1.047) * 26)}px`, ['--fy' as any]: `${Math.round(Math.sin(k * 1.047) * 26)}px` }} />
          ))}
        </span>
        {salvo ? 'Na minha lista' : 'Minha lista'}
      </button>
      {erro && <p className="text-[0.6875rem] text-red-400">Não foi possível salvar. Tente novamente.</p>}
    </div>
  );
}
