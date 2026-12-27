// Capas empilhadas em leque (usado nas coleções/franquias). Só visual.
export function LequeCapas({ capas }: { capas: string[] }) {
  const lista = capas.filter(Boolean).slice(0, 4);
  if (lista.length < 2) return null;
  const n = lista.length;
  return (
    <div className="relative shrink-0 w-[clamp(5.5rem,9vw,9rem)] aspect-[2/3]" aria-hidden="true">
      {lista.map((c, i) => {
        const centro = i - (n - 1) / 2;
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={c} alt="" loading="lazy"
            className="absolute inset-0 w-full h-full object-cover rounded-md capa-sombra"
            style={{ transform: `translateX(${centro * 26}%) rotate(${centro * 9}deg)`, transformOrigin: '50% 100%', zIndex: i }} />
        );
      })}
    </div>
  );
}
