'use client';

import { useEffect } from 'react';
import { registrarErroCliente } from '@/lib/erroCliente';

// Diagnóstico da tela de login (aparelhos que não respondem): registra UMA vez que a página "ligou"
// (tamanho real da tela, escala da letra) e o 1º toque/tecla (qual elemento recebeu). Só números e nomes de tags,
// nenhum texto digitado. Limites do registrarErroCliente: poucos registros por sessão.
export function LoginDiagnostico() {
  useEffect(() => {
    const de = document.documentElement;
    // Também no console do navegador (no ADB: adb logcat | grep CEC), para quando a rede não deixa o registro sair
    console.log(`[CEC] login montou ${window.innerWidth}x${window.innerHeight} dpr=${window.devicePixelRatio} fonte=${getComputedStyle(de).fontSize} tv=${de.hasAttribute('data-tv')} altura-pagina=${de.scrollHeight}`);
    registrarErroCliente(
      'login:diagnostico',
      `montou ${window.innerWidth}x${window.innerHeight} dpr=${window.devicePixelRatio} fonte=${getComputedStyle(de).fontSize} tv=${de.hasAttribute('data-tv')} altura-pagina=${de.scrollHeight}`
    );
    const erro = (e: ErrorEvent) => { console.log(`[CEC] erro-js ${e.message}`); registrarErroCliente('login:erro-js', e.error || e.message); };
    const rejeicao = (e: PromiseRejectionEvent) => { console.log(`[CEC] promessa ${String((e.reason && e.reason.message) || e.reason)}`); registrarErroCliente('login:promessa', e.reason); };
    let jaToque = false;
    const toque = (e: Event) => {
      if (jaToque) return;
      jaToque = true;
      const alvo = e.target as HTMLElement | null;
      const desc = (n: HTMLElement | null) => (n ? `${n.tagName.toLowerCase()}${n.id ? '#' + n.id : ''}.${String(n.className || '').split(' ').slice(0, 2).join('.')}` : 'nenhum');
      let topo = 'n/a';
      if (e instanceof MouseEvent || (typeof PointerEvent !== 'undefined' && e instanceof PointerEvent)) {
        topo = desc(document.elementFromPoint((e as MouseEvent).clientX, (e as MouseEvent).clientY) as HTMLElement | null);
      }
      console.log(`[CEC] toque ${e.type} alvo=${desc(alvo)} no-ponto=${topo} foco=${desc(document.activeElement as HTMLElement | null)}`);
      registrarErroCliente('login:1o-toque', `${e.type} alvo=${desc(alvo)} no-ponto=${topo} foco=${desc(document.activeElement as HTMLElement | null)}`);
    };
    window.addEventListener('error', erro);
    window.addEventListener('unhandledrejection', rejeicao);
    document.addEventListener('click', toque, true);
    document.addEventListener('keydown', toque, true);
    return () => {
      window.removeEventListener('error', erro);
      window.removeEventListener('unhandledrejection', rejeicao);
      document.removeEventListener('click', toque, true);
      document.removeEventListener('keydown', toque, true);
    };
  }, []);
  return null;
}
