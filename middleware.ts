import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

// Porteiro: sem sessão (cookie do Supabase) ninguém vê nada — só /login (e a página de apresentação
// /login/bem-vindo, para quem não tem conta) e /redefinir-senha. Agora a sessão é VALIDADA de verdade no Supabase (um cookie
// inventado não passa) — com cache de 60 s por aparelho para não gastar chamadas, renovação automática do login e, se o
// Supabase estiver fora do ar, o porteiro deixa passar (nunca tranca ninguém por falha de rede). A checagem do perfil
// escolhido continua no navegador (GuardaPerfil). A validação só liga com PORTEIRO_ESTRITO=1 na Vercel (desligada por padrão: causou volta ao login).
const validadas = new Map<string, number>(); // cookie de sessão -> validade do cache (ms)
const CACHE_MS = 60_000;
const LIVRES = ['/login', '/redefinir-senha', '/diagnostico'];
// Robôs de PRÉVIA de link (WhatsApp, Telegram, Facebook, X, Discord...): em /filmes/ID e /series/ID recebem uma página mínima só
// com nome, sinopse e imagem do título (o cartão do link) — nunca o catálogo nem a tela de detalhes.
const ROBO_PREVIA = /whatsapp|telegrambot|facebookexternalhit|facebot|twitterbot|discordbot|slackbot|linkedinbot|skypeuripreview|pinterest|embedly|vkshare|line-poker|signal|viber|iMessage|redditbot/i;
const TITULO = /^\/(filmes|series)\/(\d+)\/?$/;

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (LIVRES.some((p) => pathname === p || pathname.startsWith(p + '/'))) return NextResponse.next();
  const t = TITULO.exec(pathname);
  if (t && ROBO_PREVIA.test(req.headers.get('user-agent') || '')) {
    const u = req.nextUrl.clone();
    u.pathname = `/compartilhar/${t[1]}/${t[2]}`;
    return NextResponse.rewrite(u);
  }
  const logado = req.cookies.getAll().some((c) => /^sb-.+-auth-token/.test(c.name));
  if (logado) {
    const urlSb = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const chaveSb = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (process.env.PORTEIRO_ESTRITO !== '1' || !urlSb || !chaveSb) return NextResponse.next();
    const sessao = req.cookies.getAll().filter((c) => /^sb-.+-auth-token/.test(c.name)).map((c) => `${c.name}=${c.value}`).sort().join(';');
    const agora = Date.now();
    if ((validadas.get(sessao) || 0) > agora) return NextResponse.next();
    let res = NextResponse.next({ request: req });
    try {
      const sb = createServerClient(urlSb, chaveSb, {
        cookies: {
          getAll: () => req.cookies.getAll(),
          setAll: (lista: { name: string; value: string; options?: any }[]) => {
            lista.forEach(({ name, value }) => req.cookies.set(name, value));
            res = NextResponse.next({ request: req });
            lista.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
          }
        }
      });
      const resp: any = await Promise.race([sb.auth.getUser(), new Promise((r) => setTimeout(() => r({ timeout: true }), 3500))]);
      if (resp?.timeout) return res; // Supabase lento: deixa passar
      const erro = resp?.error;
      const invalida = !resp?.data?.user && erro && (erro.name === 'AuthSessionMissingError' || [400, 401, 403].includes(Number(erro.status)));
      if (!invalida) {
        if (resp?.data?.user) {
          if (validadas.size > 500) validadas.clear();
          validadas.set(sessao, agora + CACHE_MS);
        }
        return res;
      }
      // sessão falsa/vencida de vez: trata como visitante (e limpa os cookies de sessão inválidos)
      const url = req.nextUrl.clone();
      url.search = '';
      if (pathname.startsWith('/vincular')) { url.pathname = '/login'; url.searchParams.set('proximo', pathname + req.nextUrl.search); }
      else if (TITULO.test(pathname)) { url.pathname = '/login'; url.searchParams.set('proximo', pathname); }
      else url.pathname = '/login/bem-vindo';
      const saida = NextResponse.redirect(url);
      req.cookies.getAll().filter((c) => /^sb-.+-auth-token/.test(c.name)).forEach((c) => saida.cookies.delete(c.name));
      return saida;
    } catch {
      return res; // qualquer falha inesperada: não tranca ninguém
    }
  }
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
