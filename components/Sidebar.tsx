'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from './Logo';
import { AvatarHumano } from './AvatarHumano';
import { lerPerfilAtivo } from '@/lib/perfilAtivo';
import { useAdmin, Bolinha } from '@/lib/useAdmin';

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
  const { pedidos } = useAdmin();
  const asideRef = useRef<HTMLElement>(null);
  const [perfil, setPerfil] = useState<{ avatar: string; foto?: string | null } | null>(null);
  useEffect(() => {
    const p = lerPerfilAtivo();
    setPerfil(p ? { avatar: p.avatar, foto: p.foto } : null);
  }, [pathname]);

  useEffect(() => {
    setForcarFechado(false);
  }, [pathname]);

  // Largura aberta = ícone + maior nome do menu + 3px: mede o texto de verdade (qualquer fonte/tamanho/idioma).
  useEffect(() => {
    const medir = () => {
      const el = asideRef.current;
      if (!el) return;
      let max = 0;
      el.querySelectorAll<HTMLElement>('[data-sb-label]').forEach((n) => { max = Math.max(max, n.scrollWidth); });
      if (max > 0) el.style.setProperty('--sb-lab', `${Math.ceil(max) + 1}px`);
    };
    medir();
    const t = setTimeout(medir, 600);
    (document as any).fonts?.ready?.then(medir).catch(() => undefined);
    return () => clearTimeout(t);
  }, [pathname]);

  if (pathname.includes('/assistir') || ['/login', '/perfil', '/redefinir-senha'].some((p) => pathname.startsWith(p))) return null;

  const aoClicarItem = (e: React.MouseEvent<HTMLAnchorElement>) => {
    setForcarFechado(true);
    e.currentTarget.blur();
  };

  return (
    <aside
      ref={asideRef}
      onMouseLeave={() => setForcarFechado(false)}
      style={forcarFechado ? { width: 'var(--sb-w)' } : undefined}
      className="
        group hidden desk:flex desk:flex-col desk:justify-between
        fixed top-0 bottom-0 left-0 z-[130]
        w-[var(--sb-w)] hover:w-[calc(var(--sb-w)+12px+var(--sb-lab,7.5rem))] focus-within:w-[calc(var(--sb-w)+12px+var(--sb-lab,7.5rem))]
        transition-[width] duration-300 ease-out
        bg-black/70 backdrop-blur-md
        py-[clamp(0.25rem,1.2vh,1rem)] overflow-hidden overscroll-contain
        [transform:translateZ(0)]
      "
    >
      <div>
        <div className="px-[3px] mb-[clamp(0.25rem,1.5vh,2rem)] h-[clamp(2rem,6vh,4rem)] flex items-center relative">
          <Logo
            iconOnly
            width={28}
            className="absolute left-[3px] group-hover:opacity-0 group-focus-within:opacity-0 transition-opacity duration-200 shrink-0"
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

        <nav className="flex flex-col gap-[2px]">
          {ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={aoClicarItem}
                aria-current={active ? 'page' : undefined}
                className={`focusable flex items-center gap-3 pl-[3px] pr-[3px] py-[clamp(0.15rem,0.9vh,0.75rem)] text-sm whitespace-nowrap ${
                  active ? 'bg-accent/70 text-white border-l-2 border-gold' : 'text-white/90 hover:text-white'
                }`}
              >
                <i className={`ti ti-${item.icon} text-[calc(clamp(1.2rem,3.4vh,1.875rem)+7px)] shrink-0 text-white w-[var(--sb-ic)] text-center`} aria-hidden="true" />
                <span
                  className="
                    data-sb-label max-w-0 opacity-0 overflow-hidden
                    group-hover:max-w-[12rem] group-hover:opacity-100
                    group-focus-within:max-w-[12rem] group-focus-within:opacity-100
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

      <div className="flex flex-col gap-[2px] mt-2">
        <Link
          href="/admin"
          onClick={aoClicarItem}
          className="focusable flex items-center gap-3 pl-[3px] pr-[3px] py-[clamp(0.15rem,0.9vh,0.75rem)] text-sm text-white/90 hover:text-white whitespace-nowrap"
        >
          <span className="relative shrink-0 w-[var(--sb-ic)] text-center">
            <i className="ti ti-settings text-[calc(clamp(1.2rem,3.4vh,1.875rem)+7px)] text-white" aria-hidden="true" />
            <Bolinha n={pedidos} />
          </span>
          <span
            className="
              data-sb-label max-w-0 opacity-0 overflow-hidden
              group-hover:max-w-[12rem] group-hover:opacity-100
              group-focus-within:max-w-[12rem] group-focus-within:opacity-100
              transition-all duration-300
            "
          >
            Configurações
          </span>
        </Link>
        <Link
          href="/perfil"
          onClick={aoClicarItem}
          className="focusable flex items-center gap-3 pl-[3px] pr-[3px] py-[clamp(0.15rem,0.9vh,0.75rem)] text-sm text-white/90 hover:text-white whitespace-nowrap"
        >
          {/* ícone do perfil = avatar ou foto escolhida pelo usuário */}
          <span className="w-[var(--sb-ic)] h-[var(--sb-ic)] rounded-full bg-accent flex items-center justify-center shrink-0 overflow-hidden">
            {perfil?.foto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={perfil.foto} alt="" className="w-full h-full object-cover" />
            ) : perfil ? (
              <AvatarHumano chave={perfil.avatar} tamanho={32} className="w-full h-full" />
            ) : (
              <i className="ti ti-user text-white" aria-hidden="true" />
            )}
          </span>
          <span
            className="
              data-sb-label max-w-0 opacity-0 overflow-hidden
              group-hover:max-w-[12rem] group-hover:opacity-100
              group-focus-within:max-w-[12rem] group-focus-within:opacity-100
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
