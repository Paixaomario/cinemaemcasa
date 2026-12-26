'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { lerPerfilAtivo } from '@/lib/perfilAtivo';
import { MeSurpreenda } from '@/components/MeSurpreenda';

// Linha de boas-vindas na home: "Boa noite, Ana", atalho "Me surpreenda" e, em dezembro/janeiro, o Resumo do ano.
export function Saudacao() {
  const [nome, setNome] = useState('');
  const [hora, setHora] = useState(12);
  const [mes, setMes] = useState(6);
  useEffect(() => {
    const d = new Date();
    setHora(d.getHours()); setMes(d.getMonth());
    setNome((lerPerfilAtivo()?.nome || '').split(' ')[0]);
  }, []);
  const turno = hora < 5 ? 'Boa madrugada' : hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  const fim = mes === 11 || mes === 0;
  return (
    <div className="relative z-[101] flex flex-wrap items-center justify-between gap-3 px-3 pt-5 md:pt-3">
      <p className="text-[clamp(1.05rem,1.6vw,1.9rem)] font-heading font-bold text-white [text-shadow:0_2px_8px_rgba(0,0,0,0.95)]">
        {turno}{nome ? `, ${nome}` : ''}. <span className="text-gold">O que vamos ver?</span>
      </p>
      <div className="flex items-center gap-2">
        {fim && (
          <Link href="/resumo" className="focusable rounded-full border border-gold/60 text-gold hover:bg-gold hover:text-black transition px-4 py-1.5 text-[0.8125rem] font-semibold">
            Seu resumo do ano
          </Link>
        )}
        <MeSurpreenda />
      </div>
    </div>
  );
}
