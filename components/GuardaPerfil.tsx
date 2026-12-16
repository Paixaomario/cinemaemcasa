'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';
import { lerPerfilAtivo } from '@/lib/perfilAtivo';

const LIVRES = ['/login', '/perfil', '/redefinir-senha', '/assistir', '/admin'];

// Quem está logado e ainda não escolheu o perfil (ou escolheu há mais
// de 12h) vê "Quem está assistindo?" primeiro, como na Netflix.
// Visitantes sem login continuam navegando normalmente.
export function GuardaPerfil() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (LIVRES.some((p) => pathname.startsWith(p) || pathname.includes('/assistir'))) return;
    if (lerPerfilAtivo()) return;
    supabaseBrowser.auth.getSession().then(({ data }) => {
      if (data.session) router.replace('/perfil');
    });
  }, [pathname, router]);

  return null;
}
