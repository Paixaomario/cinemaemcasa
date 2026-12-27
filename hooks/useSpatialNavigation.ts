'use client';

import { useEffect, useRef } from 'react';

type Direcao = 'up' | 'down' | 'left' | 'right';

const INTERVALO_MINIMO_MS = 70;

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

  if (linha && card) {
    // Posição do cartão DENTRO da linha, medida por retângulos (não por
    // offsetLeft, que muda conforme o wrapper — era isso que travava o
    // Top 10 na 5ª capa).
    const alvoX = card.getBoundingClientRect().left - linha.getBoundingClientRect().left + linha.scrollLeft;
    linha.scrollLeft = Math.max(0, alvoX - linha.clientWidth / 2 + card.offsetWidth / 2);
  }

  const secao = el.closest('section') as HTMLElement | null;
  if (hero && secao && window.innerWidth >= 768) {
    const topo = secao.getBoundingClientRect().top + window.scrollY - hero.offsetHeight;
    window.scrollTo({ top: Math.max(0, topo), behavior: 'auto' });
  } else {
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'auto' });
  }
}

const SELETOR_FOCAVEL =
  'a[href],button:not([disabled]),input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"]),.focusable';

function visivel(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return false;
  const st = getComputedStyle(el);
  return st.visibility !== 'hidden' && st.display !== 'none' && st.opacity !== '0';
}

/** Todos os elementos que podem receber foco na página (poucos, fora das linhas de capas). */
function focaveisDaPagina(excluirMenu: boolean): HTMLElement[] {
  const aside = document.querySelector('aside');
  return Array.from(document.querySelectorAll<HTMLElement>(SELETOR_FOCAVEL)).filter(
    (el) =>
      visivel(el) &&
      !(excluirMenu && aside?.contains(el)) &&
      !el.closest('[aria-hidden="true"]') &&
      !(el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'file')
  );
}

/**
 * Navegação geométrica para telas SEM carrossel (detalhes, busca, pedidos, perfil, admin…):
 * vai para o elemento mais próximo na direção da seta. Devolve o alvo ou null.
 */
function vizinhoGeometrico(atual: HTMLElement, direcao: Direcao): HTMLElement | null {
  const a = atual.getBoundingClientRect();
  const ax = a.left + a.width / 2;
  const ay = a.top + a.height / 2;
  let melhor: HTMLElement | null = null;
  let melhorNota = Infinity;
  for (const el of focaveisDaPagina(true)) {
    if (el === atual || atual.contains(el) || el.contains(atual)) continue;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dx = cx - ax;
    const dy = cy - ay;
    let principal: number;
    let lateral: number;
    if (direcao === 'right') { if (r.left < a.right - 2 && dx <= 4) continue; principal = dx; lateral = Math.abs(dy); }
    else if (direcao === 'left') { if (r.right > a.left + 2 && dx >= -4) continue; principal = -dx; lateral = Math.abs(dy); }
    else if (direcao === 'down') { if (r.top < a.bottom - 2 && dy <= 4) continue; principal = dy; lateral = Math.abs(dx); }
    else { if (r.bottom > a.top + 2 && dy >= -4) continue; principal = -dy; lateral = Math.abs(dx); }
    if (principal <= 0) continue;
    const nota = principal + lateral * 2.5;
    if (nota < melhorNota) { melhorNota = nota; melhor = el; }
  }
  return melhor;
}

function primeiroDoConteudo(): HTMLElement | null {
  const lista = focaveisDaPagina(true).filter((el) => !el.closest('[data-sino]'));
  lista.sort((x, y) => {
    const a = x.getBoundingClientRect();
    const b = y.getBoundingClientRect();
    return Math.abs(a.top - b.top) > 12 ? a.top - b.top : a.left - b.left;
  });
  return lista[0] || null;
}

function rolarParaVista(el: HTMLElement) {
  el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'auto' });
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

      // Pop-up aberto (aria-modal): o foco fica PRESO nele; as setas só andam entre os botões do pop-up e o fundo não rola.
      const modal = document.querySelector<HTMLElement>('[aria-modal="true"]');
      if (modal) {
        const itens = Array.from(modal.querySelectorAll<HTMLElement>(SELETOR_FOCAVEL)).filter(visivel);
        if (itens.length) {
          e.preventDefault();
          const atualM = document.activeElement as HTMLElement | null;
          const i = atualM ? itens.indexOf(atualM) : -1;
          const prox = i < 0 ? 0 : direction === 'down' || direction === 'right' ? Math.min(i + 1, itens.length - 1) : Math.max(i - 1, 0);
          itens[prox].focus({ preventScroll: true });
        }
        return;
      }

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
        // Sem carrossel (perfil, detalhes, busca…): primeiro elemento do conteúdo; por último o menu.
        const alvo = primeira || primeiroDoConteudo() || document.querySelector<HTMLElement>('aside a[href="/"]');
        if (focar(alvo)) trazerParaVista(alvo);
        return;
      }

      const emMenu = !!aside && aside.contains(current);
      const emConteudo = !!main && main.contains(current);
      const card = current.closest('[data-carousel-card]') as HTMLElement | null;
      const linha = card?.parentElement as HTMLElement | null;

      // Menu → conteúdo (direita)
      if (direction === 'right' && emMenu) {
        const cartao = focavelDentro(main?.querySelector('section [data-carousel-card]'));
        const comHero = !!document.querySelector('[data-hero-fixo]');
        let alvo = cartao;
        if (cartao && !comHero) {
          // Página de detalhes etc.: se há botões mais acima que a primeira capa, começa por eles.
          const topo = primeiroDoConteudo();
          if (topo && topo.getBoundingClientRect().top + window.scrollY < cartao.getBoundingClientRect().top + window.scrollY) alvo = null;
        }
        if (alvo) {
          e.preventDefault();
          ultimoProcessadoRef.current = agora;
          focar(alvo);
          trazerParaVista(alvo);
          return;
        }
        // Página sem carrossel (detalhes, busca, pedidos…): primeiro botão/campo do conteúdo.
        const primeiro = primeiroDoConteudo();
        if (primeiro) {
          e.preventDefault();
          ultimoProcessadoRef.current = agora;
          focar(primeiro);
          rolarParaVista(primeiro);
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

      // Fora das linhas de capas (sino, detalhes, busca, pedidos, perfil, admin…): navegação geométrica.
      if (!card || !linha) {
        const noCampoDeTexto = current.tagName === 'TEXTAREA' || (current.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit'].includes((current as HTMLInputElement).type));
        if (noCampoDeTexto && (direction === 'left' || direction === 'right')) {
          // Na TV as setas sempre navegam; no computador só saem do campo quando o cursor está na ponta.
          const tv = document.documentElement.hasAttribute('data-tv');
          const campo = current as HTMLInputElement;
          const naPonta = direction === 'left' ? (campo.selectionStart ?? 0) === 0 && (campo.selectionEnd ?? 0) === 0 : (campo.selectionStart ?? 0) >= campo.value.length;
          if (!tv && !naPonta) return; // cursor do texto
        }
        const alvo = vizinhoGeometrico(current, direction);
        if (alvo) {
          e.preventDefault();
          ultimoProcessadoRef.current = agora;
          focar(alvo);
          rolarParaVista(alvo);
        } else if (direction === 'left' && !!aside) {
          // sem nada à esquerda → volta ao menu lateral (item da página atual, ou Início)
          const itemAtual = aside.querySelector<HTMLElement>('a[aria-current="page"]') || aside.querySelector<HTMLElement>('a[href="/"]');
          if (itemAtual) {
            e.preventDefault();
            ultimoProcessadoRef.current = agora;
            focar(itemAtual);
          }
        }
        return;
      }
      if (!emConteudo) return;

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
        // Páginas sem linhas de capas acima/abaixo (detalhes): navegação geométrica, para o foco nunca ficar preso.
        if (!document.querySelector('[data-hero-fixo]')) {
          const g = vizinhoGeometrico(current, direction);
          if (g) {
            e.preventDefault();
            ultimoProcessadoRef.current = agora;
            focar(g);
            rolarParaVista(g);
            return;
          }
        }
        // Primeira linha + seta para cima: vai ao sino de notificações (se existir).
        if (direction === 'up') {
          const sino = document.querySelector<HTMLElement>('[data-sino] button');
          if (sino) {
            e.preventDefault();
            ultimoProcessadoRef.current = agora;
            focar(sino);
          }
        }
        // Sem linha acima/abaixo: deixa a página rolar normalmente.
        return;
      }

      // Sempre vai para a PRIMEIRA capa da linha de cima/baixo (e a
      // linha volta ao início) — navegação previsível, como nos
      // grandes streamings.
      const alvo = focavelDentro(linhaAlvo.firstElementChild);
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
