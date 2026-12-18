'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';
import { lerPerfilAtivo } from '@/lib/perfilAtivo';

const LIVRES = ['/login', '/redefinir-senha'];

// Como nos grandes streamings: sem login não se vê nada; logado, mas sem
// perfil escolhido (ou escolhido há mais de 12h), vai para "Quem está
// assistindo?". Enquanto confere, uma tela preta cobre o conteúdo.
export function GuardaPerfil() {
  const pathname = usePathname() || '';
  const router = useRouter();
  const livre = LIVRES.some((p) => pathname === p || pathname.startsWith(p + '/'));
  const [liberado, setLiberado] = useState(false);

  useEffect(() => {
    if (livre) return;
    let ativo = true;
    supabaseBrowser.auth.getSession().then(async ({ data }) => {
      if (!ativo) return;
      // Sem "Manter conectado": ao abrir o navegador de novo, pede login outra vez.
      try {
        if (data.session && localStorage.getItem('manter_logado') === '0' && !sessionStorage.getItem('sessao_ativa')) {
          await supabaseBrowser.auth.signOut();
          router.replace('/login');
          return;
        }
      } catch {
        // ignora
      }
      if (!data.session) {
        router.replace('/login');
        return;
      }
      if (pathname.startsWith('/perfil') || pathname.startsWith('/vincular') || lerPerfilAtivo()) {
        setLiberado(true);
        return;
      }
      router.replace('/perfil');
    });
    return () => {
      ativo = false;
    };
  }, [pathname, livre, router]);

  if (livre || liberado) return null;
  return <div className="fixed inset-0 z-[500] bg-black" aria-hidden="true" />;
}
