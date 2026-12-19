'use client';

import { useEffect, useState } from 'react';

type EventoInstalar = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

const CHAVE = 'instalar_app_dispensado';

// Convite para instalar o sistema como aplicativo (celular): no
// Android/Chrome abre o instalador nativo; no iPhone (Safari não tem
// instalador automático) mostra o passo a passo "Compartilhar > Adicionar
// à Tela de Início". Some se já estiver instalado e, se dispensado, só
// volta depois de 7 dias.
export function InstalarApp() {
  const [evento, setEvento] = useState<EventoInstalar | null>(null);
  const [ios, setIos] = useState(false);
  const [visivel, setVisivel] = useState(false);
  const [ajudaIos, setAjudaIos] = useState(false);

  useEffect(() => {
    if (!window.matchMedia('(max-width: 767px)').matches) return;
    const instalado =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (instalado) return;
    try {
      const quando = Number(localStorage.getItem(CHAVE) || 0);
      if (Date.now() - quando < 7 * 86_400_000) return;
    } catch {
      // sem localStorage — mostra mesmo assim
    }

    const ehIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    setIos(ehIos);
    if (ehIos) setVisivel(true);

    const aoPoderInstalar = (e: Event) => {
      e.preventDefault();
      setEvento(e as EventoInstalar);
      setVisivel(true);
    };
    window.addEventListener('beforeinstallprompt', aoPoderInstalar);
    return () => window.removeEventListener('beforeinstallprompt', aoPoderInstalar);
  }, []);

  const dispensar = () => {
    try {
      localStorage.setItem(CHAVE, String(Date.now()));
    } catch {
      // ignora
    }
    setVisivel(false);
  };

  const instalar = async () => {
    if (evento) {
      await evento.prompt();
      await evento.userChoice.catch(() => null);
      setEvento(null);
      dispensar();
    } else if (ios) {
      setAjudaIos(true);
    }
  };

  if (!visivel) return null;

  return (
    <div className="md:hidden fixed left-3 right-3 bottom-[84px] z-[60] bg-panel border border-white/15 rounded-2xl p-3 shadow-[0_6px_24px_rgba(0,0,0,0.7)]">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="" className="w-12 h-12 rounded-xl shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-[0.875rem] font-bold text-white leading-tight">Cinema em Casa</p>
          <p className="text-[0.75rem] text-white/70 leading-tight">Instale o app na tela inicial</p>
        </div>
        <button onClick={instalar} className="focusable bg-accent text-white text-[0.8125rem] font-medium rounded-card px-4 py-2">
          Instalar
        </button>
        <button onClick={dispensar} aria-label="Agora não" className="focusable text-white/60 px-1">
          <i className="ti ti-x" aria-hidden="true" />
        </button>
      </div>
      {ajudaIos && (
        <p className="text-[0.75rem] text-white/80 mt-3 leading-snug">
          No Safari, toque em <i className="ti ti-share-2" aria-hidden="true" /> <b>Compartilhar</b> e depois em{' '}
          <b>“Adicionar à Tela de Início”</b>.
        </p>
      )}
    </div>
  );
}
