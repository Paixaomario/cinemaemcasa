import { NextResponse, type NextRequest } from 'next/server';

// Porteiro: sem sessão (cookie do Supabase) ninguém vê nada — só /login e
// /redefinir-senha. Só olha o cookie (sem chamar o Supabase), então é leve
// e fica dentro do plano gratuito. A checagem completa é feita no navegador
// (GuardaPerfil), que também exige o perfil escolhido.
const LIVRES = ['/login', '/redefinir-senha'];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (LIVRES.some((p) => pathname === p || pathname.startsWith(p + '/'))) return NextResponse.next();
  const logado = req.cookies.getAll().some((c) => /^sb-.+-auth-token/.test(c.name));
  if (logado) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = '';
  if (pathname.startsWith('/vincular')) url.searchParams.set('proximo', pathname + req.nextUrl.search);
  return NextResponse.redirect(url);
}

export const config = {
  // fora: arquivos estáticos, ícones, service worker e rotas /api
  matcher: ['/((?!_next/|api/|favicon|icons/|.*\\..*).*)']
};
