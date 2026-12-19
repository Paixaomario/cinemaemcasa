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
  const [estado, setEstado] = useState<'oculto' | 'pronto' | 'ativo' | 'negado'>('oculto');

  useEffect(() => {
    if (!CHAVE_PUBLICA || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
    if (Notification.permission === 'denied') return setEstado('negado');
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setEstado(sub ? 'ativo' : 'pronto'))
      .catch(() => {});
  }, []);

  const ativar = async () => {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return setEstado('negado');
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(CHAVE_PUBLICA) });
    const { data: u } = await supabaseBrowser.auth.getUser();
    if (!u.user) return;
    await supabaseBrowser.from('push_subscriptions').insert({
      user_id: u.user.id,
      subscription_data: sub.toJSON(),
      device_name: navigator.userAgent.slice(0, 80),
      user_agent: navigator.userAgent
    });
    setEstado('ativo');
  };

  if (estado === 'oculto') return null;
  return (
    <div className="border-t border-border mt-1 pt-2 px-2 pb-1">
      {estado === 'pronto' && (
        <button onClick={ativar} className="focusable text-[0.75rem] text-gold underline">Avisar neste aparelho quando chegar filme novo</button>
      )}
      {estado === 'ativo' && <p className="text-[0.75rem] text-white/60">Avisos ativados neste aparelho.</p>}
      {estado === 'negado' && <p className="text-[0.75rem] text-white/60">Avisos bloqueados no navegador.</p>}
    </div>
  );
}
