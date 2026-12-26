export default function CarregandoBusca() {
  return (
    <div className="px-5 pt-6" aria-busy="true" aria-label="Carregando">
      <div className="esqueleto h-12 w-full max-w-[34rem] rounded-card mb-6" />
      <div className="flex gap-2 overflow-hidden">
        {Array.from({ length: 8 }).map((_, j) => (
          <div key={j} className="esqueleto shrink-0 w-[31vw] md:w-[11vw] aspect-[2/3] rounded-card" />
        ))}
      </div>
    </div>
  );
}
