'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAdmin, Bolinha } from '@/lib/useAdmin';

const ITEMS = [
  { href: '/', label: 'Início', icon: 'home' },
  { href: '/filmes', label: 'Filmes', icon: 'movie' },
  { href: '/series', label: 'Séries', icon: 'device-tv' },
  { href: '/infantil', label: 'Infantil', icon: 'mood-kid' },
  { href: '/busca', label: 'Buscar', icon: 'search' },
  { href: '/perfil', label: 'Perfil', icon: 'user' }
];

// Agente de menu (mobile): barra flutuante com cantos arredondados,
// efeito vidro e sombra — igual ao padrão da barra inferior do
// Telegram — em vez de uma barra reta colada na borda da tela.
export function BottomNav() {
  const pathname = usePathname();
  const { admin, pedidos } = useAdmin();
  const [extra, setExtra] = useState(false);

  // Menu "Mais" aberto no celular: fecha sozinho após 3 s sem nenhum toque.
  useEffect(() => {
    if (!extra) return;
    let t = setTimeout(() => setExtra(false), 3000);
    const reiniciar = () => { clearTimeout(t); t = setTimeout(() => setExtra(false), 3000); };
    window.addEventListener('touchstart', reiniciar, { passive: true });
    window.addEventListener('pointerdown', reiniciar, { passive: true });
    return () => { clearTimeout(t); window.removeEventListener('touchstart', reiniciar); window.removeEventListener('pointerdown', reiniciar); };
  }, [extra]);

  // Some invisível na página de exibição (player) — precisa ser tela
  // cheia, sem elementos de navegação por cima do vídeo.
  if (pathname.includes('/assistir') || ['/login', '/perfil', '/redefinir-senha'].some((p) => pathname.startsWith(p))) return null;

  const EXTRAS = [
    { href: '/minha-lista', label: 'Minha lista', icon: 'heart' },
    { href: '/historico', label: 'Histórico', icon: 'history' },
    { href: '/pedidos', label: 'Pedidos', icon: 'message-plus' },
    { href: '/controle', label: 'Controle', icon: 'device-remote' },
    { href: '/juntos', label: 'Juntos', icon: 'users' },
    { href: '/votar', label: 'Votar', icon: 'thumb-up' },
    ...(admin ? [{ href: '/admin', label: 'Configurações', icon: 'settings' }] : [])
  ];

  return (
    <>
      {extra && (
        <div className="desk:hidden fixed left-3 right-3 bottom-[4.75rem] z-30 bg-black/95 border border-white/10 rounded-2xl shadow-[0_6px_24px_rgba(0,0,0,0.5)] flex justify-around items-center py-3 px-2">
          {EXTRAS.map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setExtra(false)} className="relative flex flex-col items-center gap-0.5 px-3 py-1">
              <span className="relative">
                <i className={`ti ti-${item.icon} text-2xl text-white`} aria-hidden="true" />
                {item.href === '/admin' && <Bolinha n={pedidos} />}
              </span>
              <span className="text-[0.6875rem] text-white/80">{item.label}</span>
            </Link>
          ))}
        </div>
      )}
    <nav
      className="
        desk:hidden fixed left-3 right-3 bottom-3 z-30
        bg-black/90 border border-white/10
        rounded-2xl shadow-[0_6px_24px_rgba(0,0,0,0.5)]
        flex justify-around items-center py-2 px-1
      "
    >
      {ITEMS.map((item) => {
        const active = pathname === item.href;
        return (
          <Link key={item.href} href={item.href} className="flex flex-col items-center gap-0.5 px-1 py-0.5">
            <i
              className={`ti ti-${item.icon} text-lg`}
              style={{ color: active ? '#E8C97A' : '#FFFFFF' }}
              aria-hidden="true"
            />
            <span className="text-[0.5625rem]" style={{ color: active ? '#E8C97A' : 'rgba(255,255,255,0.75)' }}>
              {item.label}
            </span>
          </Link>
        );
      })}
      <button onClick={() => setExtra((v) => !v)} aria-label="Mais opções" aria-expanded={extra} className="relative flex flex-col items-center gap-0.5 px-1 py-0.5">
        <span className="relative">
          <i className={`ti ti-chevron-up text-lg text-white transition-transform ${extra ? 'rotate-180' : ''}`} aria-hidden="true" />
          {!extra && <Bolinha n={pedidos} />}
        </span>
        <span className="text-[0.5625rem] text-white/75">Mais</span>
      </button>
    </nav>
    </>
  );
}
