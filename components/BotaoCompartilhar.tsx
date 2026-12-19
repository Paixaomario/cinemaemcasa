'use client';

import { useState } from 'react';

// Envia o link do título (WhatsApp ou menu de compartilhar do aparelho).
// Não cria sala: quem recebe assiste quando quiser (diferente do Assistir Juntos).
export function BotaoCompartilhar({ href, titulo }: { href: string; titulo: string }) {
  const [copiado, setCopiado] = useState(false);

  const compartilhar = async () => {
    const url = `${window.location.origin}${href}`;
    const texto = `Vamos assistir "${titulo}" no Cinema em Casa?`;
    try {
      if (navigator.share) {
        await navigator.share({ title: titulo, text: texto, url });
        return;
      }
    } catch {
      return; // pessoa cancelou
    }
    const wa = `https://wa.me/?text=${encodeURIComponent(`${texto} ${url}`)}`;
    const w = window.open(wa, '_blank', 'noopener');
    if (!w) {
      try { await navigator.clipboard.writeText(url); setCopiado(true); setTimeout(() => setCopiado(false), 2500); } catch {}
    }
  };

  return (
    <button
      onClick={compartilhar}
      className="focusable bg-white/10 border border-border text-white text-[clamp(1rem,1.3vw,1.6rem)] px-[clamp(1.2rem,1.8vw,2.4rem)] py-[clamp(0.6rem,0.9vw,1.2rem)] font-medium rounded-card"
    >
      <i className="ti ti-brand-whatsapp mr-2" aria-hidden="true" />
      {copiado ? 'Link copiado!' : 'Compartilhar'}
    </button>
  );
}
