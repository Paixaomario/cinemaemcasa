import Link from 'next/link';

// 404 temática: bilheteria de cinema.
export default function NaoEncontrado() {
  return (
    <main className="min-h-[80vh] flex items-center justify-center px-6 text-center">
      <div className="max-w-md">
        <div className="relative mx-auto mb-6 w-[15rem] rotate-[-3deg] rounded-xl border-2 border-dashed border-[#E8C97A]/70 bg-[#0d1218] px-5 py-6 shadow-[0_18px_50px_rgba(0,0,0,0.7)]">
          <p className="text-[0.6875rem] tracking-[0.2em] text-[#E8C97A]">CINEMA EM CASA</p>
          <p className="font-titulo font-bold text-[3.2rem] leading-none text-white my-1">404</p>
          <p className="text-[0.75rem] tracking-[0.14em] text-white/60">SESSÃO CANCELADA</p>
          <span className="absolute -left-2.5 top-1/2 w-5 h-5 rounded-full bg-black" aria-hidden="true" />
          <span className="absolute -right-2.5 top-1/2 w-5 h-5 rounded-full bg-black" aria-hidden="true" />
        </div>
        <h1 className="font-titulo text-[1.5rem] font-bold mb-1">Esta sessão foi cancelada</h1>
        <p className="text-sm text-white/70 mb-6">O título pode ter saído de cartaz ou o endereço está errado.</p>
        <div className="flex flex-col gap-2">
          <Link href="/busca" className="focusable rounded-full px-6 py-2.5 text-[0.9375rem] font-semibold text-black bg-gradient-to-b from-[#F6E3A8] to-[#C9A24B]">
            Buscar um título
          </Link>
          <Link href="/" className="focusable text-sm text-white/80 underline py-2">
            Voltar para a sala principal
          </Link>
        </div>
      </div>
    </main>
  );
}
