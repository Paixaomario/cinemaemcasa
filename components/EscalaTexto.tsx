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
  const [contraste, setContraste] = useState(false);
  const [sons, setSons] = useState(true);
  const [semTema, setSemTema] = useState(false);
  const [legFundo, setLegFundo] = useState('');
  const [leg, setLeg] = useState('');
  const [capas, setCapas] = useState('');
  // Qualidade do vídeo neste aparelho: vira o cookie cec_qualidade, que o servidor lê ao abrir o filme/episódio
  // (lib/versaoLeve.ts). Títulos sem versão menor continuam tocando o original.
  const [qualidade, setQualidade] = useState('');
  const [medida, setMedida] = useState('');
  useEffect(() => { try { const [mb, n] = (localStorage.getItem('cec-q-auto-medida') || '').split('|'); if (mb) setMedida(`${mb} Mbps · ${({ '': 'Original', media: '720p', economica: '480p', minima: 'Mínima' } as Record<string, string>)[n] ?? 'Original'}`); } catch { /* ok */ } }, []);
  const [cinemaOn, setCinemaOn] = useState(true);
  useEffect(() => { try { setCinemaOn(localStorage.getItem('cec-cinema') !== '0'); } catch { /* ok */ } }, []);
  const alternarCinema = () => { const v = !cinemaOn; setCinemaOn(v); try { localStorage.setItem('cec-cinema', v ? '1' : '0'); } catch { /* ok */ } };
  useEffect(() => { try { setQualidade(document.cookie.match(/(?:^|; )cec_qualidade=(\w+)/)?.[1] || ''); } catch { /* ok */ } }, []);
  const escolherQualidade = (v: string) => { setQualidade(v); try { document.cookie = v ? `cec_qualidade=${v}; path=/; max-age=31536000; samesite=lax` : 'cec_qualidade=; path=/; max-age=0; samesite=lax'; } catch { /* ok */ } };
  useEffect(() => { try { setCapas(localStorage.getItem('cec-capas') || ''); } catch { /* ok */ } }, []);
  const escolherCapas = (v: string) => { setCapas(v); try { localStorage.setItem('cec-capas', v); } catch { /* ok */ } if (v) document.documentElement.setAttribute('data-capas', v); else document.documentElement.removeAttribute('data-capas'); };
  useEffect(() => { try { setLeg(localStorage.getItem('cec-leg') || ''); } catch { /* ok */ } }, []);
  const escolherLeg = (v: string) => { setLeg(v); aplicarLegenda(v); try { localStorage.setItem('cec-leg', v); } catch { /* ok */ } };
  useEffect(() => { try { setEconomia(localStorage.getItem('cec-economia') === '1'); setClaro(localStorage.getItem('cec-tema') === 'claro'); } catch { /* ok */ } }, []);
  useEffect(() => { try { setContraste(localStorage.getItem('cec-contraste') === 'alto'); setSons(localStorage.getItem('cec-sons') !== '0'); setSemTema(localStorage.getItem('cec-sem-tema') === '1'); setLegFundo(localStorage.getItem('cec-legfundo') || ''); } catch { /* ok */ } }, []);
  const alternarContraste = () => { const v = !contraste; setContraste(v); try { localStorage.setItem('cec-contraste', v ? 'alto' : ''); } catch { /* ok */ } if (v) document.documentElement.setAttribute('data-contraste', 'alto'); else document.documentElement.removeAttribute('data-contraste'); };
  const alternarSons = () => { const v = !sons; setSons(v); try { localStorage.setItem('cec-sons', v ? '1' : '0'); } catch { /* ok */ } };
  const alternarSemTema = () => { const v = !semTema; setSemTema(v); try { localStorage.setItem('cec-sem-tema', v ? '1' : '0'); } catch { /* ok */ } };
  const escolherLegFundo = (v: string) => { setLegFundo(v); try { localStorage.setItem('cec-legfundo', v); } catch { /* ok */ } if (v) document.documentElement.setAttribute('data-legfundo', v); else document.documentElement.removeAttribute('data-legfundo'); };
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
      <p className="text-white/70 text-[1rem] mt-2">Qualidade do vídeo neste aparelho</p>
      <div className="flex flex-wrap justify-center gap-2">
        {[['', 'Automática'], ['original', 'Original'], ['media', 'Média (720p)'], ['economica', 'Econômica (480p)'], ['minima', 'Mínima']].map(([v, r]) => (
          <button key={r} onClick={() => escolherQualidade(v)} aria-pressed={(qualidade === 'auto' ? '' : qualidade) === v} className={`focusable px-4 py-2 rounded-card text-[1rem] ${qualidade === v ? 'bg-gold text-black font-bold' : 'bg-white/10 text-white'}`}>{r}</button>
        ))}
      </div>
      <p className="text-white/50 text-[0.875rem] max-w-[34rem] text-center">{qualidade === '' || qualidade === 'auto' ? `Automática: o sistema mede a sua internet e escolhe a melhor qualidade que não trava${medida ? ` (agora: ${medida})` : ''}. ` : ''}Vale no próximo filme ou episódio que você abrir; títulos que ainda não têm versão menor tocam no original.</p>
      <p className="text-white/70 text-[1rem] mt-2">Abertura de cinema ao assistir</p>
      <div className="flex gap-2">
        {[[true, 'Ligada'], [false, 'Desligada']].map(([v, r]) => (
          <button key={String(r)} onClick={() => { if (cinemaOn !== v) alternarCinema(); }} aria-pressed={cinemaOn === v} className={`focusable px-4 py-2 rounded-card text-[1rem] ${cinemaOn === v ? 'bg-gold text-black font-bold' : 'bg-white/10 text-white'}`}>{String(r)}</button>
        ))}
      </div>
      <p className="text-white/70 text-[1rem] mt-2">Fundo da legenda</p>
      <div className="flex gap-2">
        {[['', 'Sem fundo'], ['translucido', 'Translúcido'], ['solido', 'Sólido']].map(([v, r]) => (
          <button key={v} onClick={() => escolherLegFundo(v)} aria-pressed={legFundo === v} className={`focusable px-4 py-2 rounded-card text-[1rem] ${legFundo === v ? 'bg-gold text-black font-bold' : 'bg-white/10 text-white'}`}>{r}</button>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-2 mt-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[1rem] text-white/80">Tamanho das capas:</span>
          {([['pequenas', 'Pequenas'], ['', 'Normal'], ['grandes', 'Grandes']] as const).map(([v, r]) => (
            <button key={r} onClick={() => escolherCapas(v)} aria-pressed={capas === v} className={`focusable px-4 py-2 rounded-card text-[1rem] ${capas === v ? 'bg-gold text-black font-bold' : 'bg-white/10 text-white'}`}>{r}</button>
          ))}
        </div>
        <button onClick={alternarContraste} aria-pressed={contraste} className={`focusable px-4 py-2 rounded-card text-[1rem] ${contraste ? 'bg-gold text-black font-bold' : 'bg-white/10 text-white'}`}>Alto contraste: {contraste ? 'ligado' : 'desligado'}</button>
        <button onClick={alternarSons} aria-pressed={sons} className={`focusable px-4 py-2 rounded-card text-[1rem] ${sons ? 'bg-gold text-black font-bold' : 'bg-white/10 text-white'}`}>Sons e vibração: {sons ? 'ligados' : 'desligados'}</button>
        <button onClick={alternarSemTema} aria-pressed={!semTema} className={`focusable px-4 py-2 rounded-card text-[1rem] ${!semTema ? 'bg-gold text-black font-bold' : 'bg-white/10 text-white'}`}>Detalhes de datas especiais: {!semTema ? 'ligados' : 'desligados'}</button>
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
