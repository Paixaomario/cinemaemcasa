'use client';

import { useEffect, useState } from 'react';

type EventoInstalar = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};
type Plataforma = 'nativo' | 'ios' | 'mac-safari' | 'android-manual' | 'desktop-manual';

const CHAVE = 'instalar_app_dispensado';

// Pop-up convidando a instalar o sistema como aplicativo, em qualquer navegador/aparelho compatível:
// - Chrome/Edge/Brave/Opera/Samsung (Android, Windows, Mac, Linux, ChromeOS): instalador nativo (beforeinstallprompt);
// - iPhone/iPad (Safari): passo a passo "Compartilhar → Adicionar à Tela de Início";
// - Safari no Mac (Sonoma+): "Arquivo → Adicionar ao Dock";
// - Android sem instalador automático: passo a passo pelo menu ⋮.
// Não aparece na TV, nem se já estiver instalado. Dispensado: volta só depois de 7 dias.
export function InstalarApp() {
  const [evento, setEvento] = useState<EventoInstalar | null>(null);
  const [plataforma, setPlataforma] = useState<Plataforma | null>(null);
  const [visivel, setVisivel] = useState(false);

  // Botão "Instalar aplicativo" (tela de perfis) reabre este pop-up quando quiser, mesmo depois de dispensado.
  useEffect(() => {
    const forcar = () => {
      const ua = navigator.userAgent;
      const ehIos = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
      const safariMac = /macintosh/i.test(ua) && /safari/i.test(ua) && !/chrome|chromium|edg|opr|firefox/i.test(ua) && !ehIos;
      setPlataforma((p) => (evento ? 'nativo' : p || (ehIos ? 'ios' : safariMac ? 'mac-safari' : /android/i.test(ua) ? 'android-manual' : 'desktop-manual')));
      setVisivel(true);
    };
    window.addEventListener('cec-instalar', forcar);
    return () => window.removeEventListener('cec-instalar', forcar);
  }, [evento]);

  useEffect(() => {
    if (document.documentElement.hasAttribute('data-tv')) return;
    const instalado =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (instalado) return;
    try {
      if (Date.now() - Number(localStorage.getItem(CHAVE) || 0) < 3 * 86_400_000) return;
    } catch { /* sem localStorage */ }

    const ua = navigator.userAgent;
    const ehIos = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    const safariMac = /macintosh/i.test(ua) && /safari/i.test(ua) && !/chrome|chromium|edg|opr|firefox/i.test(ua) && !ehIos;
    const android = /android/i.test(ua);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const mostrar = (p: Plataforma) => { setPlataforma(p); timer = setTimeout(() => setVisivel(true), 3500); };

    if (ehIos) mostrar('ios');
    else if (safariMac) mostrar('mac-safari');

    const aoPoderInstalar = (e: Event) => {
      e.preventDefault();
      setEvento(e as EventoInstalar);
      if (timer) clearTimeout(timer);
      mostrar('nativo');
    };
    window.addEventListener('beforeinstallprompt', aoPoderInstalar);
    window.addEventListener('appinstalled', () => setVisivel(false));
    // Android sem o evento (alguns navegadores): depois de 8 s sem ele, mostra o passo a passo manual.
    const reserva = setTimeout(() => { setPlataforma((p) => { if (!p) { setVisivel(true); return android ? 'android-manual' : 'desktop-manual'; } return p; }); }, 8000);
    return () => {
      window.removeEventListener('beforeinstallprompt', aoPoderInstalar);
      if (timer) clearTimeout(timer);
      if (reserva) clearTimeout(reserva);
    };
  }, []);

  const dispensar = () => {
    try { localStorage.setItem(CHAVE, String(Date.now())); } catch { /* ignora */ }
    setVisivel(false);
  };

  const instalar = async () => {
    if (!evento) return;
    await evento.prompt();
    const escolha = await evento.userChoice.catch(() => null);
    setEvento(null);
    dispensar();
    if (escolha && escolha.outcome === 'accepted') window.location.href = '/ajuda'; // instalou: mostra o guia de uso

  };

  if (!visivel || !plataforma) return null;

  return (
    <div className="fixed inset-0 z-[400] bg-black/70 flex items-end md:items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Instalar o aplicativo">
      <div className="w-full max-w-[26rem] bg-panel border border-white/15 rounded-2xl p-5 shadow-[0_10px_40px_rgba(0,0,0,0.8)]">
        <div className="flex items-center gap-3 mb-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-192.png" alt="" className="w-14 h-14 rounded-xl shrink-0" />
          <div>
            <p className="text-[1.0625rem] font-bold text-white leading-tight">Instalar Cinema em Casa</p>
            <p className="text-[0.8125rem] text-white/70 leading-tight">Abre como um app, em tela cheia, e recebe avisos de novidades.</p>
          </div>
        </div>

        {plataforma === 'ios' && (
          <p className="text-[0.875rem] text-white/85 leading-snug mb-4">
            No Safari, toque em <b>Compartilhar</b> (o quadrado com a seta para cima) e depois em <b>“Adicionar à Tela de Início”</b>.
          </p>
        )}
        {plataforma === 'mac-safari' && (
          <p className="text-[0.875rem] text-white/85 leading-snug mb-4">
            No Safari, abra o menu <b>Arquivo → Adicionar ao Dock</b>.
          </p>
        )}
        {plataforma === 'android-manual' && (
          <p className="text-[0.875rem] text-white/85 leading-snug mb-4">
            Toque no menu <b>⋮</b> do navegador e escolha <b>“Instalar app”</b> ou <b>“Adicionar à tela inicial”</b>.
          </p>
        )}

        {plataforma === 'desktop-manual' && (
          <p className="text-[0.875rem] text-white/85 leading-snug mb-4">
            No Chrome, Edge ou Brave, clique no ícone <b>Instalar</b> na barra de endereço ou em <b>⋮ → Instalar Cinema em Casa</b>. No Firefox do computador não há instalação; use o Chrome ou o Edge.
          </p>
        )}

        <a href="/ajuda" className="focusable block text-center text-gold underline text-[0.875rem] mb-3">Ver guia de uso para cada aparelho</a>

        <div className="flex gap-2 justify-end">
          <button onClick={dispensar} className="focusable text-white/70 text-[0.875rem] px-4 py-2">Agora não</button>
          {plataforma === 'nativo' ? (
            <button onClick={instalar} className="focusable bg-gold text-black font-bold text-[0.9375rem] rounded-card px-5 py-2">Instalar</button>
          ) : (
            <button onClick={dispensar} className="focusable bg-gold text-black font-bold text-[0.9375rem] rounded-card px-5 py-2">Entendi</button>
          )}
        </div>
      </div>
    </div>
  );
}
