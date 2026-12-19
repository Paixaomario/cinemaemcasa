'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from './Logo';

const ITEMS = [
  { href: '/', label: 'Início', icon: 'home' },
  { href: '/filmes', label: 'Filmes', icon: 'movie' },
  { href: '/series', label: 'Séries', icon: 'device-tv' },
  { href: '/infantil', label: 'Infantil', icon: 'mood-kid' },
  { href: '/minha-lista', label: 'Minha lista', icon: 'heart' },
  { href: '/historico', label: 'Histórico', icon: 'history' },
  { href: '/pedidos', label: 'Pedidos', icon: 'message-plus' },
  { href: '/busca', label: 'Buscar', icon: 'search' }
];

// Agente de menu lateral: efeito vidro (glass) de verdade — fundo
// translúcido com blur — sem nenhuma borda, encolhido mostrando só
// ícones brancos quando não está em uso, expandindo com nomes ao focar
// (mouse ou controle remoto/setas via :focus-within). Some por completo
// na página de exibição (player). Fecha sozinho assim que um item é
// clicado (mesmo que o mouse continue em cima dele).
export function Sidebar() {
  const pathname = usePathname();
  const [forcarFechado, setForcarFechado] = useState(false);

  useEffect(() => {
    setForcarFechado(false);
  }, [pathname]);

  if (pathname.includes('/assistir') || ['/login', '/perfil', '/redefinir-senha'].some((p) => pathname.startsWith(p))) return null;

  const aoClicarItem = (e: React.MouseEvent<HTMLAnchorElement>) => {
    setForcarFechado(true);
    e.currentTarget.blur();
  };

  return (
    <aside
      onMouseLeave={() => setForcarFechado(false)}
      style={forcarFechado ? { width: 92 } : undefined}
      className="
        group hidden md:flex md:flex-col md:justify-between
        fixed inset-y-0 left-0 z-[130]
        w-[92px] hover:w-[192px] focus-within:w-[192px]
        transition-[width] duration-300 ease-out
        bg-black/60
        py-5 overflow-hidden
      "
    >
      <div>
        <div className="px-[14px] mb-8 h-16 flex items-center relative">
          <Logo
            iconOnly
            width={64}
            className="absolute left-[14px] group-hover:opacity-0 group-focus-within:opacity-0 transition-opacity duration-200 shrink-0"
          />
          <Logo
            width={150}
            className="
              opacity-0 -translate-x-1
              group-hover:opacity-100 group-hover:translate-x-0
              group-focus-within:opacity-100 group-focus-within:translate-x-0
              transition-all duration-300
            "
          />
        </div>

        <nav className="flex flex-col gap-1">
          {ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={aoClicarItem}
                className={`focusable flex items-center gap-3 pl-[26px] pr-[3px] py-3 text-sm whitespace-nowrap ${
                  active ? 'bg-accent/70 text-white border-l-2 border-gold' : 'text-white/90 hover:text-white'
                }`}
              >
                <i className={`ti ti-${item.icon} text-[30px] shrink-0 text-white`} aria-hidden="true" />
                <span
                  className="
                    max-w-0 opacity-0 overflow-hidden
                    group-hover:max-w-[115px] group-hover:opacity-100
                    group-focus-within:max-w-[115px] group-focus-within:opacity-100
                    transition-all duration-300
                  "
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex flex-col gap-1">
        <Link
          href="/admin"
          onClick={aoClicarItem}
          className="focusable flex items-center gap-3 pl-[26px] pr-[3px] py-3 text-sm text-white/90 hover:text-white whitespace-nowrap"
        >
          <i className="ti ti-settings text-[30px] shrink-0 text-white" aria-hidden="true" />
          <span
            className="
              max-w-0 opacity-0 overflow-hidden
              group-hover:max-w-[115px] group-hover:opacity-100
              group-focus-within:max-w-[115px] group-focus-within:opacity-100
              transition-all duration-300
            "
          >
            Configurações
          </span>
        </Link>
        <Link
          href="/perfil"
          onClick={aoClicarItem}
          className="focusable flex items-center gap-3 pl-[26px] pr-[3px] py-3 text-sm text-white/90 hover:text-white whitespace-nowrap"
        >
          <span className="w-[22px] h-[22px] rounded-full bg-accent flex items-center justify-center text-[10px] shrink-0">
            <i className="ti ti-user text-white" aria-hidden="true" />
          </span>
          <span
            className="
              max-w-0 opacity-0 overflow-hidden
              group-hover:max-w-[115px] group-hover:opacity-100
              group-focus-within:max-w-[115px] group-focus-within:opacity-100
              transition-all duration-300
            "
          >
            Perfil
          </span>
        </Link>
      </div>
    </aside>
  );
}
