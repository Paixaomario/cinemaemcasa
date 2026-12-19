import Link from 'next/link';

interface Ator {
  nome: string;
  personagem?: string;
  foto?: string;
}

interface Props {
  elenco: Ator[];
}

// Elenco principal com foto redonda + nome, em linha horizontal com
// rolagem — no lugar da lista de texto corrido de antes. Ator sem foto
// (nem do banco, nem do TMDB) mostra um círculo com a inicial do nome.
export function ElencoRow({ elenco }: Props) {
  if (elenco.length === 0) return null;

  return (
    <div className="mb-6">
      <p className="text-[clamp(0.95rem,1.3vw,1.6rem)] text-white/70 mb-3">Elenco principal</p>
      <div className="flex gap-4 overflow-x-auto pb-2">
        {elenco.slice(0, 10).map((ator, idx) => (
          <Link
            key={idx}
            href={`/ator?nome=${encodeURIComponent(ator.nome)}`}
            aria-label={`Ver títulos com ${ator.nome}`}
            className="focusable flex flex-col items-center text-center shrink-0 w-[clamp(80px,7vw,150px)] rounded-md"
          >
            {ator.foto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={ator.foto}
                alt={ator.nome}
                className="w-[clamp(4rem,5.5vw,7.5rem)] h-[clamp(4rem,5.5vw,7.5rem)] rounded-full object-cover mb-1.5"
              />
            ) : (
              <div className="w-[clamp(4rem,5.5vw,7.5rem)] h-[clamp(4rem,5.5vw,7.5rem)] rounded-full bg-card flex items-center justify-center mb-1.5 text-white/60 text-lg font-medium">
                {ator.nome.charAt(0)}
              </div>
            )}
            <p className="text-[clamp(0.8rem,1vw,1.3rem)] text-white/90 leading-tight line-clamp-2">{ator.nome}</p>
            {ator.personagem && (
              <p className="text-[clamp(0.75rem,0.9vw,1.15rem)] text-textmuted leading-tight line-clamp-1">{ator.personagem}</p>
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}
