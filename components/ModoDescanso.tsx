'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

const OCIOSO_MS = 30 * 60 * 1000;

// Protetor de tela: após 30 min sem uso (fora do player) escurece a tela com a
// marca "Cinema em Casa" flutuando. Qualquer tecla/toque volta. Sem chamadas de rede.
export function ModoDescanso() {
  const path = usePathname() || '';
  const [ativo, setAtivo] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const [pos, setPos] = useState({ x: 20, y: 30 });

  useEffect(() => {
    if (path.includes('/assistir')) { setAtivo(false); return; }
    const reiniciar = () => {
      setAtivo(false);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setAtivo(true), OCIOSO_MS);
    };
    const ev = ['keydown', 'pointerdown', 'pointermove', 'scroll', 'touchstart'];
    ev.forEach((e) => window.addEventListener(e, reiniciar, { passive: true }));
    reiniciar();
    return () => { ev.forEach((e) => window.removeEventListener(e, reiniciar)); clearTimeout(timer.current); };
  }, [path]);

  useEffect(() => {
    if (!ativo) return;
    const t = setInterval(() => setPos({ x: 5 + Math.random() * 60, y: 10 + Math.random() * 70 }), 8000);
    return () => clearInterval(t);
  }, [ativo]);

  if (!ativo) return null;
  return (
    <div className="fixed inset-0 z-[300] bg-black" aria-hidden="true">
      <div
        className="absolute font-heading font-bold text-3xl md:text-5xl text-gold/60 transition-all duration-[8000ms] ease-in-out"
        style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
      >
        CINEMA EM CASA
      </div>
    </div>
  );
}
