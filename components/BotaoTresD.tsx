import Link from 'next/link';
import type { ReactNode } from 'react';

interface Props {
  href?: string;
  onClick?: () => void;
  icone: string;
  legenda: string;
  valor?: number | string | null;
  sub?: string;
  /** Mini-tabela dentro do botão: [rótulo, valor] em colunas. */
  linhas?: [string, string | number | null | undefined][];
  variante?: 'normal' | 'alerta' | 'ouro';
  children?: ReactNode;
}

// Botão em relevo (3D) com ícone, legenda, número (quando existir) e detalhe. Link ou botão.
export function BotaoTresD({ href, onClick, icone, legenda, valor, sub, linhas, variante = 'normal' }: Props) {
  const cls = `focusable btn3d ${variante === 'alerta' ? 'btn3d-alerta' : variante === 'ouro' ? 'btn3d-ouro' : ''}`;
  const conteudo = (
    <>
      <span className="flex items-start justify-between gap-2">
        <i className={`ti ti-${icone} btn3d-icone`} aria-hidden="true" />
        {valor !== undefined && valor !== null && <span className="btn3d-num">{valor}</span>}
      </span>
      <span>
        <span className="btn3d-legenda block">{legenda}</span>
        {sub && <span className="btn3d-sub block mt-0.5">{sub}</span>}
      </span>
      {linhas && linhas.length > 0 && (
        <span className="grid grid-cols-2 gap-x-3 gap-y-1 border-t border-white/20 pt-2 btn3d-sub">
          {linhas.map(([r, v]) => (
            <span key={r} className="flex flex-col">
              <span className="opacity-70 text-[0.85em]">{r}</span>
              <span className="font-bold text-[1.15em]">{v ?? '—'}</span>
            </span>
          ))}
        </span>
      )}
    </>
  );
  return href ? (
    <Link href={href} className={cls}>{conteudo}</Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>{conteudo}</button>
  );
}

export function VoltarAdmin({ titulo }: { titulo?: string }) {
  return (
    <Link href="/admin" className="focusable inline-flex items-center gap-2 rounded-xl px-4 py-2 mb-3 text-[clamp(0.85rem,1.1vw,1.4rem)] font-medium text-white bg-gradient-to-b from-[#2a6aa0] to-[#123456] border border-gold/40 shadow-[0_4px_0_#0a2238]">
      <i className="ti ti-arrow-left" aria-hidden="true" /> {titulo || 'Painel'}
    </Link>
  );
}
