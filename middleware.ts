import { NextResponse, type NextRequest } from 'next/server';

// Porteiro: sem sessão (cookie do Supabase) ninguém vê nada — só /login (e a página de apresentação
// /login/bem-vindo, para quem não tem conta) e /redefinir-senha. Só olha o cookie (sem chamar o Supabase), então é leve
// e fica dentro do plano gratuito. A checagem completa é feita no navegador
// (GuardaPerfil), que também exige o perfil escolhido.
const LIVRES = ['/login', '/redefinir-senha', '/diagnostico'];
// Robôs de PRÉVIA de link (WhatsApp, Telegram, Facebook, X, Discord...): em /filmes/ID e /series/ID recebem uma página mínima só
// com nome, sinopse e imagem do título (o cartão do link) — nunca o catálogo nem a tela de detalhes.
const ROBO_PREVIA = /whatsapp|telegrambot|facebookexternalhit|facebot|twitterbot|discordbot|slackbot|linkedinbot|skypeuripreview|pinterest|embedly|vkshare|line-poker|signal|viber|iMessage|redditbot/i;
const TITULO = /^\/(filmes|series)\/(\d+)\/?$/;

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (LIVRES.some((p) => pathname === p || pathname.startsWith(p + '/'))) return NextResponse.next();
  const t = TITULO.exec(pathname);
  if (t && ROBO_PREVIA.test(req.headers.get('user-agent') || '')) {
    const u = req.nextUrl.clone();
    u.pathname = `/compartilhar/${t[1]}/${t[2]}`;
    return NextResponse.rewrite(u);
  }
  const logado = req.cookies.getAll().some((c) => /^sb-.+-auth-token/.test(c.name));
  if (logado) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.search = '';
  if (pathname.startsWith('/vincular')) { url.pathname = '/login'; url.searchParams.set('proximo', pathname + req.nextUrl.search); }
  else if (TITULO.test(pathname)) { url.pathname = '/login'; url.searchParams.set('proximo', pathname); } // quem recebeu o link de um título entra e cai nele
  else url.pathname = '/login/bem-vindo'; // visitante sem conta: só a página de apresentação
  return NextResponse.redirect(url);
}

export const config = {
  // fora: arquivos estáticos, ícones, service worker e rotas /api
  matcher: ['/((?!_next/|api/|favicon|icons/|.*\\..*).*)']
};
