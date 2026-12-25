'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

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
  const pathname = usePathname() || '';
  const livre = ['/login', '/perfil', '/redefinir-senha'].some((p) => pathname.startsWith(p));
  const [progresso, setProgresso] = useState(0);
  const [visivel, setVisivel] = useState(!livre);
  const [saindo, setSaindo] = useState(false);

  useEffect(() => {
    if (livre) {
      setVisivel(false);
      return;
    }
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

    // Duração mínima de 6s para dar tempo de ler as informações, e só
    // chega a 100% quando a página REALMENTE terminou de carregar:
    // evento load + fontes + imagem do banner (ou 20s, o que vier antes).
    const MINIMO_MS = 1800; // antes 6 s: deixava TV/projetor/PC com aparência de lentidão
    const inicio = Date.now();
    let carregou = document.readyState === 'complete';
    let fontes = false;
    const aoCarregar = () => {
      carregou = true;
    };
    window.addEventListener('load', aoCarregar);
    document.fonts?.ready.then(() => {
      fontes = true;
    }).catch(() => {
      fontes = true;
    });
    if (!document.fonts) fontes = true;

    const bannerPronto = () => {
      const img = document.querySelector<HTMLImageElement>('[data-hero-fixo] img, main img');
      if (!img) return Date.now() - inicio > 3000; // páginas sem banner
      return img.complete && img.naturalWidth > 0;
    };

    const id = setInterval(() => {
      const decorrido = Date.now() - inicio;
      const pronto = (carregou && fontes && bannerPronto()) || decorrido > 5_000;
      setProgresso((atual) => {
        const alvoTempo = Math.min(90, (decorrido / MINIMO_MS) * 90);
        if (pronto && decorrido >= MINIMO_MS) return Math.min(100, atual + 3);
        return Math.min(95, Math.max(atual, Math.min(alvoTempo, 90)) + (decorrido > MINIMO_MS ? 0.05 : 0));
      });
      if (decorrido > 7_000) setProgresso(100); // segurança: nunca prende a tela
    }, 100);

    return () => {
      clearInterval(id);
      window.removeEventListener('load', aoCarregar);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      style={{ opacity: saindo ? 0 : 1, pointerEvents: saindo ? 'none' : 'auto' }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="Cinema em Casa" className="w-[320px] max-w-[70vw] md:w-[460px]" />

      <div className="w-[260px] md:w-[420px] h-1.5 bg-white/15 rounded-full overflow-hidden mt-2">
        <div className="h-full bg-gold" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-[1.375rem] md:text-[1.75rem] font-heading font-bold text-white tabular-nums">{pct}%</p>

      <div className="text-center text-white/70 leading-relaxed px-6">
        <p className="text-[0.875rem] md:text-[1.125rem]">{texto}</p>
        <p className="text-[0.75rem] md:text-[0.9375rem] mt-3">
          Cinema em Casa · versão 1.0
        </p>
        <p className="text-[0.75rem] md:text-[0.9375rem]">Seu acervo pessoal de filmes e séries, em qualquer tela</p>
        <p className="text-[0.6875rem] md:text-[0.8125rem] text-white/45 mt-2">
          Use as setas do controle para navegar · OK para assistir · Voltar para sair
        </p>
      </div>
    </div>
  );
}
