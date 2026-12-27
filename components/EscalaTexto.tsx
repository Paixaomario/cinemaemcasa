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

function aplicarLegenda(v: string) {
  const el = document.documentElement;
  if (v) el.setAttribute('data-leg', v); else el.removeAttribute('data-leg');
}

// Tamanho do texto por aparelho (TV, projetor, celular): fica salvo neste aparelho.
export function EscalaTextoAplicar() {
  useEffect(() => { try { aplicar(localStorage.getItem(CHAVE) || ''); aplicarLegenda(localStorage.getItem('cec-leg') || ''); } catch { /* ok */ } }, []);
  return null;
}

function Interruptor({ chave, rotulo }: { chave: string; rotulo: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => { try { setOn(localStorage.getItem(chave) === '1'); } catch { /* ok */ } }, [chave]);
  const alternar = () => { const v = !on; setOn(v); try { localStorage.setItem(chave, v ? '1' : '0'); } catch { /* ok */ } };
  return (
    <button onClick={alternar} aria-pressed={on} className={`focusable px-4 py-2 rounded-card text-[1rem] ${on ? 'bg-gold text-black font-bold' : 'bg-white/10 text-white'}`}>
      {on ? '✓ ' : ''}{rotulo}
    </button>
  );
}

export function EscalaTextoControle() {
  const [atual, setAtual] = useState('');
  const [economia, setEconomia] = useState(false);
  const [claro, setClaro] = useState(false);
  const [leg, setLeg] = useState('');
  useEffect(() => { try { setLeg(localStorage.getItem('cec-leg') || ''); } catch { /* ok */ } }, []);
  const escolherLeg = (v: string) => { setLeg(v); aplicarLegenda(v); try { localStorage.setItem('cec-leg', v); } catch { /* ok */ } };
  useEffect(() => { try { setEconomia(localStorage.getItem('cec-economia') === '1'); setClaro(localStorage.getItem('cec-tema') === 'claro'); } catch { /* ok */ } }, []);
  const alternarTema = () => { const v = !claro; setClaro(v); try { localStorage.setItem('cec-tema', v ? 'claro' : 'escuro'); } catch { /* ok */ } if (v) document.documentElement.setAttribute('data-tema', 'claro'); else document.documentElement.removeAttribute('data-tema'); };
  const alternarEconomia = () => { const v = !economia; setEconomia(v); try { localStorage.setItem('cec-economia', v ? '1' : '0'); } catch { /* ok */ } };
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
      <div className="flex flex-wrap justify-center gap-2 mt-1">
        <Interruptor chave="cec-auto-abertura" rotulo="Pular abertura sozinho" />
        <Interruptor chave="cec-economia" rotulo="Economia de dados" />
        <Interruptor chave="cec-sem-cinema" rotulo="Desligar tela cheia automática (PC)" />
      </div>
      <p className="text-white/70 text-[1rem] mt-2">Tamanho da legenda</p>
      <div className="flex gap-2">
        {[['', 'Normal'], ['grande', 'Grande'], ['enorme', 'Enorme']].map(([v, r]) => (
          <button key={v} onClick={() => escolherLeg(v)} aria-pressed={leg === v} className={`focusable px-4 py-2 rounded-card text-[1rem] ${leg === v ? 'bg-gold text-black font-bold' : 'bg-white/10 text-white'}`}>{r}</button>
        ))}
      </div>
      <button onClick={alternarTema} aria-pressed={claro} className={`focusable mt-2 px-4 py-2 rounded-card text-[1rem] ${claro ? 'bg-gold text-black font-bold' : 'bg-white/10 text-white'}`}>
        Tema claro (experimental): {claro ? 'ligado' : 'desligado'}
      </button>
      <button onClick={alternarEconomia} aria-pressed={economia} className={`focusable mt-2 px-4 py-2 rounded-card text-[1rem] ${economia ? 'bg-gold text-black font-bold' : 'bg-white/10 text-white'}`}>
        Economia de dados: {economia ? 'ligada (sem trailers em vídeo; vale após recarregar)' : 'desligada'}
      </button>
    </div>
  );
}
