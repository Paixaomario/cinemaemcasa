import Link from 'next/link';

export default function NaoEncontrado() {
  return (
    <main className="min-h-[70vh] flex items-center justify-center px-6 text-center">
      <div className="max-w-sm">
        <i className="ti ti-movie-off text-5xl text-white/60 block mb-3" aria-hidden="true" />
        <h1 className="text-lg font-medium mb-1">Título não encontrado</h1>
        <p className="text-sm text-white/70 mb-5">Ele pode ter sido removido ou o endereço está errado.</p>
        <div className="flex flex-col gap-2">
          <Link href="/busca" className="focusable bg-accent text-white text-sm font-medium rounded-card px-5 py-2.5">
            Buscar um título
          </Link>
          <Link href="/" className="focusable text-sm text-white/80 underline py-2">
            Ir para o início
          </Link>
        </div>
      </div>
    </main>
  );
}
