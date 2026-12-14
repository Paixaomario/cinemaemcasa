'use client';

import { useEffect, useState } from 'react';

const ETAPAS = [
  { ate: 25, texto: 'Iniciando o sistema…' },
  { ate: 60, texto: 'Carregando seu catálogo…' },
  { ate: 90, texto: 'Preparando a sua tela…' },
  { ate: 100, texto: 'Tudo pronto!' }
];

// Tela de abertura (padrão dos grandes streamings): logo, barra de
// progresso de 0 a 100% e informações do sistema abaixo. É renderizada
// JÁ NO HTML do servidor (visível antes de qualquer script carregar) —
// por isso aparece na hora, inclusive na TV, em vez de uma tela cinza
// enquanto a página pesada carrega. O progresso avança sozinho até 90%
// e chega a 100% quando a página termina de carregar de verdade.
// Aparece uma vez por sessão.
export function SplashScreen() {
  const [progresso, setProgresso] = useState(0);
  const [visivel, setVisivel] = useState(true);
  const [saindo, setSaindo] = useState(false);

  useEffect(() => {
    let ja = false;
    try {
      ja = !!sessionStorage.getItem('splash_exibida');
      sessionStorage.setItem('splash_exibida', '1');
    } catch {
      // sem sessionStorage — mostra mesmo assim
    }
    if (ja) {
      setVisivel(false);
      return;
    }

    const inicio = Date.now();
    let pronto = document.readyState === 'complete';
    const aoCarregar = () => {
      pronto = true;
    };
    window.addEventListener('load', aoCarregar);

    const id = setInterval(() => {
      const decorrido = Date.now() - inicio;
      setProgresso((atual) => {
        // Sobe suave até 90%; só passa disso quando a página carregou
        // (e depois de um mínimo de 900ms para não piscar).
        const teto = pronto && decorrido > 900 ? 100 : 90;
        const passo = pronto ? 6 : Math.max(0.4, (90 - atual) * 0.04);
        return Math.min(teto, Math.round((atual + passo) * 10) / 10);
      });
      if (decorrido > 45_000) setProgresso(100); // segurança
    }, 100);

    return () => {
      clearInterval(id);
      window.removeEventListener('load', aoCarregar);
    };
  }, []);

  useEffect(() => {
    if (progresso >= 100 && !saindo) {
      setSaindo(true);
      const t = setTimeout(() => setVisivel(false), 400);
      return () => clearTimeout(t);
    }
  }, [progresso, saindo]);

  if (!visivel) return null;

  const pct = Math.floor(progresso);
  const texto = (ETAPAS.find((e) => pct < e.ate) || ETAPAS[ETAPAS.length - 1]).texto;

  return (
    <div
      className="fixed inset-0 z-[500] bg-black flex flex-col items-center justify-center gap-5 transition-opacity duration-300"
      style={{ opacity: saindo ? 0 : 1 }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="Cinema em Casa" className="w-[320px] max-w-[70vw] md:w-[460px]" />

      <div className="w-[260px] md:w-[420px] h-1.5 bg-white/15 rounded-full overflow-hidden mt-2">
        <div className="h-full bg-gold" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-[22px] md:text-[28px] font-heading font-bold text-white tabular-nums">{pct}%</p>

      <div className="text-center text-white/70 leading-relaxed px-6">
        <p className="text-[14px] md:text-[18px]">{texto}</p>
        <p className="text-[12px] md:text-[15px] mt-3">
          Cinema em Casa · versão 1.0
        </p>
        <p className="text-[12px] md:text-[15px]">Seu acervo pessoal de filmes e séries, em qualquer tela</p>
        <p className="text-[11px] md:text-[13px] text-white/45 mt-2">
          Use as setas do controle para navegar · OK para assistir · Voltar para sair
        </p>
      </div>
    </div>
  );
}
