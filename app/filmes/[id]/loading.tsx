// Esqueleto da página de um título: aparece NA HORA ao navegar (na TV, em vez de a tela ficar parada esperando).
export default function CarregandoTitulo() {
  return (
    <div className="px-4 md:px-10 pt-8" aria-busy="true" aria-label="Carregando">
      <div className="esqueleto w-full aspect-[21/9] rounded-card mb-6 max-h-[45vh]" />
      <div className="esqueleto h-10 w-2/3 max-w-xl rounded mb-4" />
      <div className="esqueleto h-4 w-full max-w-3xl rounded mb-2" />
      <div className="esqueleto h-4 w-5/6 max-w-3xl rounded mb-2" />
      <div className="esqueleto h-4 w-2/3 max-w-3xl rounded mb-6" />
      <div className="esqueleto h-12 w-44 rounded-card" />
    </div>
  );
}
