// Aviso para quem não é administrador: centralizado na tela e com texto que cresce na TV/projetor.
export function AreaRestrita() {
  return (
    <div className="min-h-[100dvh] flex items-center justify-center px-6 text-center">
      <div>
        <i className="ti ti-lock text-gold text-[clamp(3rem,6vw,8rem)]" aria-hidden="true" />
        <p className="mt-4 text-[clamp(1.25rem,2.4vw,3.2rem)] font-medium">Área restrita</p>
        <p className="mt-2 text-[clamp(1rem,1.6vw,2.2rem)] text-white/70">Esta área é exclusiva para administradores.</p>
      </div>
    </div>
  );
}
