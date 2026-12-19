// Esqueleto exibido enquanto a página carrega (no lugar de tela vazia).
export default function Carregando() {
  return (
    <div className="px-3 md:px-6 pt-6" aria-busy="true" aria-label="Carregando">
      <div className="esqueleto w-full aspect-video rounded-card mb-6 md:max-h-[50vh]" />
      {[0, 1].map((i) => (
        <div key={i} className="mb-6">
          <div className="esqueleto h-6 w-48 rounded mb-3" />
          <div className="flex gap-1 overflow-hidden">
            {Array.from({ length: 8 }).map((_, j) => (
              <div key={j} className="esqueleto shrink-0 w-[31vw] md:w-[11vw] aspect-[2/3] rounded-card" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
