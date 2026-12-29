import Link from 'next/link';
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
  return (
    <div className="relative min-h-screen overflow-hidden bg-black text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(29,78,122,.55),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(232,201,122,.12),transparent_55%)]" />

      <header className="relative z-10 flex items-center justify-between px-5 md:px-12 py-5">
        <Logo width={130} />
        <Link href="/login" className="focusable rounded-full border border-white/25 px-5 py-2 text-[0.9375rem] font-semibold hover:bg-white/10">Entrar</Link>
      </header>

      <section className="relative z-10 px-5 md:px-12 pt-10 md:pt-20 pb-14 md:pb-24 max-w-[1100px] mx-auto text-center">
        <p className="text-[0.75rem] md:text-[0.8125rem] tracking-[0.22em] text-[#E8C97A] font-semibold mb-4">CINEMA EM CASA</p>
        <h1 className="font-titulo font-bold text-[clamp(2.25rem,6vw,4.5rem)] leading-[1.05]">Seu cinema,<br />em casa.</h1>
        <p className="mt-5 mx-auto max-w-[36rem] text-[clamp(1rem,1.6vw,1.25rem)] text-white/75">
          Filmes e séries em português, para você e sua família, em qualquer tela. Um serviço particular, de acesso por convite.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link href="/login" className="focusable w-full sm:w-auto rounded-xl px-8 py-3.5 text-[1.0625rem] font-bold text-black bg-gradient-to-b from-[#F6E3A8] via-[#E8C97A] to-[#C9A24B] shadow-[0_10px_30px_rgba(232,201,122,.3)]">
            Entrar
          </Link>
          <Link href="/login?criar=1" className="focusable w-full sm:w-auto rounded-xl px-8 py-3.5 text-[1.0625rem] font-semibold border border-white/25 hover:bg-white/10">
            Tenho um código de convite
          </Link>
        </div>

        {/* Tela de TV ilustrativa (só desenho, sem capas do catálogo) */}
        <div aria-hidden="true" className="relative mt-14 mx-auto w-[min(100%,640px)]">
          <div className="rounded-2xl border border-white/15 bg-gradient-to-br from-[#1D4E7A]/70 via-[#0b1620] to-black p-2 shadow-[0_30px_80px_rgba(29,78,122,.45)]">
            <div className="aspect-video rounded-xl bg-[radial-gradient(circle_at_30%_30%,rgba(232,201,122,.25),transparent_55%),linear-gradient(135deg,#0d2a44,#050a10)] flex items-center justify-center">
              <span className="w-16 h-16 rounded-full bg-white/15 border border-white/30 flex items-center justify-center"><i className="ti ti-player-play-filled text-[1.75rem] text-[#E8C97A]" /></span>
            </div>
          </div>
          <div className="mx-auto h-2 w-1/3 rounded-b-xl bg-white/10" />
        </div>
      </section>

      <section className="relative z-10 px-5 md:px-12 pb-16 max-w-[1100px] mx-auto" aria-label="O que você encontra">
        <h2 className="font-heading font-bold text-[clamp(1.375rem,3vw,2rem)] text-center mb-8">Feito para assistir sem complicação</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {RECURSOS.map((r) => (
            <li key={r.titulo} className="rounded-2xl border border-white/10 bg-white/[.04] p-5">
              <i className={`ti ${r.icone} text-[1.75rem] text-[#E8C97A]`} aria-hidden="true" />
              <h3 className="font-semibold mt-3 mb-1">{r.titulo}</h3>
              <p className="text-[0.9375rem] text-white/65 leading-relaxed">{r.texto}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="relative z-10 px-5 md:px-12 pb-20 max-w-[760px] mx-auto text-center">
        <div className="rounded-2xl border border-[#E8C97A]/30 bg-[#E8C97A]/[.06] p-6">
          <i className="ti ti-ticket text-[1.75rem] text-[#E8C97A]" aria-hidden="true" />
          <h2 className="font-heading font-bold text-[1.25rem] mt-2">Acesso por convite</h2>
          <p className="text-white/70 mt-2 text-[0.9375rem]">
            O Cinema em Casa é privado. Para criar sua conta você precisa de um código de convite, que só quem administra o serviço pode gerar. Se alguém convidou você, use o código que recebeu.
          </p>
        </div>
      </section>

      <footer className="relative z-10 text-center text-[0.75rem] text-white/35 pb-8 px-5">Cinema em Casa · uso pessoal e privado</footer>
    </div>
  );
}
