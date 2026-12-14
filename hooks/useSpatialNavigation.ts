'use client';

import { useEffect, useRef } from 'react';

type Direcao = 'up' | 'down' | 'left' | 'right';

const INTERVALO_MINIMO_MS = 70;
const GAP_PX = 4;

function focavelDentro(el: Element | null | undefined): HTMLElement | null {
  if (!el) return null;
  if (el.matches('.focusable')) return el as HTMLElement;
  return el.querySelector<HTMLElement>('.focusable');
}

function focar(el: HTMLElement | null) {
  if (!el) return false;
  // preventScroll: o próprio foco do navegador rolava a página (além
  // da nossa rolagem) — duas rolagens brigando era causa de lentidão.
  el.focus({ preventScroll: true });
  return true;
}

/**
 * Leva o elemento focado para a área visível — SEM animação (rolagem
 * suave em smart TV custa caro e fazia cada linha demorar). Com o hero
 * FIXO no topo, a categoria fica logo abaixo dele e a capa é
 * centralizada na linha.
 */
function trazerParaVista(el: HTMLElement | null) {
  if (!el) return;
  const hero = document.querySelector<HTMLElement>('[data-hero-fixo]');
  const card = el.closest('[data-carousel-card]') as HTMLElement | null;
  const linha = card?.parentElement as HTMLElement | null;

  if (linha) {
    const alvoX = el.offsetLeft - linha.clientWidth / 2 + el.offsetWidth / 2;
    linha.scrollLeft = Math.max(0, alvoX);
  }

  const secao = el.closest('section') as HTMLElement | null;
  if (hero && secao && window.innerWidth >= 768) {
    const topo = secao.getBoundingClientRect().top + window.scrollY - hero.offsetHeight;
    window.scrollTo({ top: Math.max(0, topo), behavior: 'auto' });
  } else {
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'auto' });
  }
}

/**
 * Navegação espacial por D-pad (setas do controle remoto / teclado).
 *
 * PERFORMANCE (LG webOS): nenhuma varredura da página/linha. Esquerda/
 * direita usam o irmão vizinho da capa (O(1)); cima/baixo calculam o
 * índice da capa na linha de cima/baixo por aritmética (largura fixa
 * das capas), sem getBoundingClientRect em milhares de elementos —
 * mesmo com a rolagem infinita acumulando centenas de capas.
 */
export function useSpatialNavigation() {
  const ultimoProcessadoRef = useRef(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const map: Record<string, Direcao> = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right'
      };
      const direction = map[e.key];
      if (!direction) return;

      const agora = performance.now();
      if (agora - ultimoProcessadoRef.current < INTERVALO_MINIMO_MS) {
        e.preventDefault();
        return;
      }

      const aside = document.querySelector<HTMLElement>('aside');
      const main = document.querySelector<HTMLElement>('main');
      const current = document.activeElement as HTMLElement | null;

      // Nada focado: primeira capa da primeira seção.
      if (!current || current === document.body) {
        e.preventDefault();
        ultimoProcessadoRef.current = agora;
        const primeira = focavelDentro(main?.querySelector('section [data-carousel-card]'));
        const alvo = primeira || document.querySelector<HTMLElement>('aside a[href="/"]');
        if (focar(alvo)) trazerParaVista(alvo);
        return;
      }

      const emMenu = !!aside && aside.contains(current);
      const emConteudo = !!main && main.contains(current);
      const card = current.closest('[data-carousel-card]') as HTMLElement | null;
      const linha = card?.parentElement as HTMLElement | null;

      // Menu → conteúdo (direita)
      if (direction === 'right' && emMenu) {
        const alvo = focavelDentro(main?.querySelector('section [data-carousel-card]'));
        if (alvo) {
          e.preventDefault();
          ultimoProcessadoRef.current = agora;
          focar(alvo);
          trazerParaVista(alvo);
        }
        return;
      }

      // Dentro do menu (poucos itens)
      if (emMenu) {
        if (direction === 'up' || direction === 'down') {
          const itens = Array.from(aside!.querySelectorAll<HTMLElement>('.focusable'));
          const i = itens.indexOf(current);
          const prox = itens[direction === 'down' ? i + 1 : i - 1];
          if (prox) {
            e.preventDefault();
            ultimoProcessadoRef.current = agora;
            focar(prox);
          }
        }
        return;
      }

      if (!emConteudo || !card || !linha) return;

      // Esquerda / direita: vizinho direto, com volta nas pontas.
      if (direction === 'left' || direction === 'right') {
        const vizinho = direction === 'right' ? card.nextElementSibling : card.previousElementSibling;

        if (!vizinho && direction === 'left') {
          // primeira coluna → menu lateral
          const inicio = aside?.querySelector<HTMLElement>('a[href="/"]');
          if (inicio) {
            e.preventDefault();
            ultimoProcessadoRef.current = agora;
            focar(inicio);
            return;
          }
        }

        const alvo = focavelDentro(vizinho) || focavelDentro(linha.firstElementChild);
        if (alvo && alvo !== current) {
          e.preventDefault();
          ultimoProcessadoRef.current = agora;
          focar(alvo);
          trazerParaVista(alvo);
        }
        return;
      }

      // Cima / baixo: linha vizinha, mesma coluna visual.
      const secao = current.closest('section') as HTMLElement | null;
      const secaoAlvo = (
        direction === 'down' ? secao?.nextElementSibling : secao?.previousElementSibling
      ) as HTMLElement | null;
      const linhaAlvo = secaoAlvo?.querySelector<HTMLElement>('[data-carousel-card]')
        ?.parentElement as HTMLElement | null;

      if (!linhaAlvo) {
        // Sem linha acima/abaixo: deixa a página rolar normalmente.
        return;
      }

      const passo = card.offsetWidth + GAP_PX;
      const colunaVisual = Math.max(0, Math.round((card.offsetLeft - linha.scrollLeft) / passo));
      const cartoes = linhaAlvo.querySelectorAll('[data-carousel-card]').length;
      let indice = Math.round(linhaAlvo.scrollLeft / passo) + colunaVisual;
      indice = Math.min(Math.max(indice, 0), Math.max(cartoes - 1, 0));

      const alvo = focavelDentro(linhaAlvo.children[indice]) || focavelDentro(linhaAlvo.firstElementChild);
      if (alvo) {
        e.preventDefault();
        ultimoProcessadoRef.current = agora;
        focar(alvo);
        trazerParaVista(alvo);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
