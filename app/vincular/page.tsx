'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';

function Conteudo() {
  const params = useSearchParams();
  const [codigo, setCodigo] = useState((params.get('c') || '').toUpperCase());
  const [estado, setEstado] = useState<'' | 'enviando' | 'ok'>('');
  const [erro, setErro] = useState('');

  const autorizar = async () => {
    setEstado('enviando');
    setErro('');
    const res = await fetch('/api/vincular', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ codigo })
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) setEstado('ok');
    else {
      setErro(d.erro || 'Não foi possível autorizar.');
      setEstado('');
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center gap-4">
      <h1 className="text-xl font-bold">Entrar na TV</h1>
      {estado === 'ok' ? (
        <p className="text-gold">Pronto! A TV vai entrar em instantes.</p>
      ) : (
        <>
          <p className="text-sm text-white/80 max-w-[320px]">Confira o código mostrado na TV e toque em autorizar.</p>
          <input
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
            placeholder="CÓDIGO"
            className="bg-card border border-border rounded-card px-4 py-3 text-center text-2xl tracking-[0.3em] w-[260px]"
          />
          {erro && <p className="text-[0.8125rem] text-red-400">{erro}</p>}
          <button
            onClick={autorizar}
            disabled={codigo.length !== 8 || estado === 'enviando'}
            className="focusable bg-accent text-white font-medium rounded-card px-8 py-3 disabled:opacity-50"
          >
            {estado === 'enviando' ? 'Autorizando...' : 'Autorizar esta TV'}
          </button>
        </>
      )}
    </div>
  );
}

export default function VincularPage() {
  return (
    <Suspense fallback={null}>
      <Conteudo />
    </Suspense>
  );
}
