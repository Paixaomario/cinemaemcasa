import type { Metadata } from 'next';
import { Logo } from '@/components/Logo';

// Página de apresentação para quem NÃO tem conta. Não mostra nenhum título, capa ou dado do catálogo:
// só explica o que é o serviço e leva para Entrar ou para criar conta com código de convite.
export const metadata: Metadata = {
  title: 'Cinema em Casa',
  description: 'Filmes e séries em português, para você e sua família, em qualquer tela. Acesso somente por convite.',
  robots: { index: false, follow: false }
};

const RECURSOS = [
  { icone: 'ti-device-tv', titulo: 'Em qualquer tela', texto: 'Na TV, no celular, no tablet ou no computador. Instale como aplicativo e abra com um toque.' },
  { icone: 'ti-users', titulo: 'Um perfil para cada pessoa', texto: 'Cada um com sua lista, seu histórico e suas recomendações. Perfil infantil com conteúdo protegido.' },
  { icone: 'ti-player-play', titulo: 'Continue de onde parou', texto: 'Comece no sofá, termine na cama: o ponto em que você parou acompanha você em todos os aparelhos.' },
  { icone: 'ti-language', titulo: 'Áudio e legendas', texto: 'Dublado ou legendado, com os idiomas de cada título à vista antes de dar o play.' },
  { icone: 'ti-keyboard', titulo: 'Feito para o controle remoto', texto: 'Navegação pensada para a TV: setas, OK e voltar, sem precisar de mouse.' },
  { icone: 'ti-ban', titulo: 'Sem anúncios', texto: 'Nada de propaganda no meio do filme. Só você e a história.' }
];

export default function BemVindoPage() {
  // Tudo cabe numa tela só (projetor, TV, computador ou celular): alturas e fontes seguem a altura da janela (vh) e os textos
  // secundários somem em telas baixas. Links comuns (<a>) em vez de navegação do Next: funcionam também em TVs/projetores antigos.
  return (
    <div className="relative h-screen min-h-[520px] overflow-hidden bg-black text-white flex flex-col">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(29,78,122,.55),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(232,201,122,.12),transparent_55%)]" />

      <header className="relative z-10 flex items-center justify-between px-[4vw] py-[2.2vh]">
        <Logo width={120} />
        <a href="/login" className="focusable rounded-full border border-white/25 px-5 py-[1vh] text-[clamp(0.875rem,2vh,1.25rem)] font-semibold hover:bg-white/10">Entrar</a>
      </header>

      <main className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center text-center px-[5vw] gap-[2.4vh]">
        <p className="text-[clamp(0.6875rem,1.7vh,1rem)] tracking-[0.22em] text-[#E8C97A] font-semibold">CINEMA EM CASA</p>
        <h1 className="font-titulo font-bold text-[clamp(1.875rem,7.5vh,4.5rem)] leading-[1.05]">Seu cinema, em casa.</h1>
        <p className="max-w-[40rem] text-[clamp(0.875rem,2.2vh,1.375rem)] text-white/75 [@media(max-height:560px)]:hidden">
          Filmes e séries em português, para você e sua família, em qualquer tela. Um serviço particular, de acesso por convite.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto">
          <a href="/login" autoFocus className="focusable w-full sm:w-auto text-center rounded-xl px-[3vh] sm:px-10 py-[1.6vh] text-[clamp(1rem,2.4vh,1.5rem)] font-bold text-black bg-gradient-to-b from-[#F6E3A8] via-[#E8C97A] to-[#C9A24B] shadow-[0_10px_30px_rgba(232,201,122,.3)]">
            Entrar
          </a>
          <a href="/login?criar=1" className="focusable w-full sm:w-auto text-center rounded-xl px-[3vh] sm:px-10 py-[1.6vh] text-[clamp(1rem,2.4vh,1.5rem)] font-semibold border border-white/25 hover:bg-white/10">
            Tenho um código de convite
          </a>
        </div>

        <ul className="grid grid-cols-3 lg:grid-cols-6 gap-x-[2vw] gap-y-[1.6vh] w-full max-w-[1100px] mt-[1.5vh] [@media(max-height:620px)]:hidden" aria-label="O que você encontra">
          {RECURSOS.map((r) => (
            <li key={r.titulo} className="flex flex-col items-center gap-1 text-center">
              <i className={`ti ${r.icone} text-[clamp(1.25rem,3.4vh,2.25rem)] text-[#E8C97A]`} aria-hidden="true" />
              <span className="font-semibold text-[clamp(0.6875rem,1.7vh,1.0625rem)] leading-tight">{r.titulo}</span>
              <span className="hidden [@media(min-height:900px)]:block text-[clamp(0.6875rem,1.4vh,0.9375rem)] text-white/60 leading-snug">{r.texto}</span>
            </li>
          ))}
        </ul>

        <p className="text-[clamp(0.6875rem,1.6vh,0.9375rem)] text-white/55 max-w-[38rem]">
          <i className="ti ti-ticket text-[#E8C97A] mr-1" aria-hidden="true" />
          Acesso por convite: o Cinema em Casa é privado. Para criar sua conta use o código que você recebeu de quem administra o serviço.
        </p>
      </main>

      <footer className="relative z-10 text-center text-[clamp(0.625rem,1.4vh,0.8125rem)] text-white/35 py-[1.6vh] px-5">Cinema em Casa · uso pessoal e privado</footer>
    </div>
  );
}
