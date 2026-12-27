import { useEffect, type RefObject } from 'react';

/** Pop-up aberto: trava a rolagem do fundo e leva o foco (TV/teclado) para o primeiro botão dele. */
export function useTravarFundo(ativo: boolean, ref: RefObject<HTMLElement>) {
  useEffect(() => {
    if (!ativo) return;
    const html = document.documentElement;
    const antes = html.style.overflow;
    html.style.overflow = 'hidden';
    const t = setTimeout(() => {
      const alvo = ref.current?.querySelector<HTMLElement>('button, a[href], input');
      alvo?.focus({ preventScroll: true });
    }, 30);
    return () => { clearTimeout(t); html.style.overflow = antes; };
  }, [ativo, ref]);
}
