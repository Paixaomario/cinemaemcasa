'use client';

import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

const CHAVE_PUBLICA = process.env.NEXT_PUBLIC_AVISOS_PUBLICA || '';

function chaveParaBytes(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

// Avisos de filme novo no aparelho (notificação push). Só aparece se o
// navegador suporta e a chave VAPID estiver configurada na Vercel.
export function AtivarAvisos() {
  const [msgErro, setMsgErro] = useState('');
  const [estado, setEstado] = useState<'oculto' | 'pronto' | 'ativo' | 'negado' | 'semsuporte' | 'semchave'>('oculto');

  // Grava (ou regrava) o aparelho no banco. Também roda sozinho quando o navegador já tinha
  // permissão de antes, mas o aparelho nunca chegou a ser salvo (versões antigas).
  const salvar = async (sub: PushSubscription) => {
    const { data: u } = await supabaseBrowser.auth.getUser();
    if (!u.user) return 'Entre na sua conta para ativar os avisos.';
    const nome = navigator.userAgent.slice(0, 80);
    await supabaseBrowser.from('push_subscriptions').delete().eq('user_id', u.user.id).eq('device_name', nome);
    let { error } = await supabaseBrowser.from('push_subscriptions').insert({
      user_id: u.user.id,
      subscription_data: sub.toJSON(),
      device_name: nome,
      user_agent: navigator.userAgent,
      active: true
    });
    if (error) {
      ({ error } = await supabaseBrowser.from('push_subscriptions').insert({ user_id: u.user.id, subscription_data: sub.toJSON() }));
    }
    return error ? 'Não foi possível salvar o aparelho: ' + error.message : '';
  };

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setEstado('semsuporte');
      return;
    }
    if (!CHAVE_PUBLICA) return setEstado('semchave');
    if (Notification.permission === 'denied') return setEstado('negado');
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then(async (sub) => {
        if (sub) {
          setEstado('ativo');
          const e = await salvar(sub); // garante que o aparelho está no banco
          if (e) setMsgErro(e);
        } else if (Notification.permission === 'granted') {
          // permissão já dada mas sem inscrição (expirou/410): reinscreve sozinho, sem toque
          try {
            const reg = await navigator.serviceWorker.ready;
            const nova = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(CHAVE_PUBLICA) });
            const e = await salvar(nova);
            if (e) { setMsgErro(e); setEstado('pronto'); } else setEstado('ativo');
          } catch { setEstado('pronto'); }
        } else setEstado('pronto');
      })
      .catch(() => setEstado('pronto'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ativar = async () => {
    setMsgErro('');
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') return setEstado('negado');
      const reg = await navigator.serviceWorker.ready;
      const antiga = await reg.pushManager.getSubscription();
      if (antiga) await antiga.unsubscribe().catch(() => {}); // recomeça limpo (chave nova)
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(CHAVE_PUBLICA) });
      const e = await salvar(sub);
      if (e) return setMsgErro(e);
      setEstado('ativo');
      try { await reg.showNotification('Avisos ativados ✅', { body: 'Você vai receber as novidades do Cinema em Casa neste aparelho.', icon: '/icons/icon-192.png' }); } catch { /* sem permissão */ }
    } catch (e: any) {
      setMsgErro('Não foi possível ativar: ' + (e?.message || 'erro desconhecido') + (/iPhone|iPad/.test(navigator.userAgent) ? ' (no iPhone, instale o app na Tela de Início primeiro)' : ''));
    }
  };

  if (estado === 'oculto') return null;
  return (
    <div className="border-t border-border mt-1 pt-2 px-2 pb-1">
      {estado === 'pronto' && (
        <button onClick={ativar} className="focusable text-[0.75rem] text-gold underline">Avisar neste aparelho quando chegar filme novo</button>
      )}
      {estado === 'ativo' && (
        <p className="text-[0.75rem] text-white/60">
          Avisos ativados neste aparelho.{' '}
          <button onClick={ativar} className="focusable underline text-gold">Reativar</button>
        </p>
      )}
      {estado === 'semsuporte' && <p className="text-[0.75rem] text-white/60">Este navegador não recebe avisos. No iPhone, instale o app na Tela de Início.</p>}
      {estado === 'semchave' && <p className="text-[0.75rem] text-white/60">Avisos ainda não configurados (falta a chave na Vercel).</p>}
      {msgErro && <p className="text-[0.75rem] text-red-400">{msgErro}</p>}
      {estado === 'negado' && <p className="text-[0.75rem] text-white/60">Avisos bloqueados no navegador.</p>}
    </div>
  );
}
