'use client';

import { useEffect, useState } from 'react';

const CHAVE = 'cec-escala-texto';
const OPCOES = [
  { v: '', rotulo: 'Normal' },
  { v: 'grande', rotulo: 'Grande' },
  { v: 'enorme', rotulo: 'Enorme' }
];

function aplicar(v: string) {
  const el = document.documentElement;
  if (v) el.setAttribute('data-escala', v); else el.removeAttribute('data-escala');
}

// Tamanho do texto por aparelho (TV, projetor, celular): fica salvo neste aparelho.
export function EscalaTextoAplicar() {
  useEffect(() => { try { aplicar(localStorage.getItem(CHAVE) || ''); } catch { /* ok */ } }, []);
  return null;
}

export function EscalaTextoControle() {
  const [atual, setAtual] = useState('');
  useEffect(() => { try { setAtual(localStorage.getItem(CHAVE) || ''); } catch { /* ok */ } }, []);
  const escolher = (v: string) => { setAtual(v); aplicar(v); try { localStorage.setItem(CHAVE, v); } catch { /* ok */ } };
  return (
    <div className="flex flex-col items-center gap-2" role="group" aria-label="Tamanho do texto neste aparelho">
      <p className="text-white/70 text-[1rem]">Tamanho do texto neste aparelho</p>
      <div className="flex gap-2">
        {OPCOES.map((o) => (
          <button key={o.v} onClick={() => escolher(o.v)} aria-pressed={atual === o.v} className={`focusable px-4 py-2 rounded-card text-[1rem] ${atual === o.v ? 'bg-gold text-black font-bold' : 'bg-white/10 text-white'}`}>{o.rotulo}</button>
        ))}
      </div>
    </div>
  );
}
