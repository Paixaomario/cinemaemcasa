/**
 * Entra em tela cheia + paisagem (celular/tablet). Precisa ser chamada
 * DENTRO do clique do usuário (o navegador só permite assim). Como a
 * tela cheia é do documento inteiro, ela continua valendo quando o app
 * troca de página (detalhes → player → próximo episódio).
 * iPhone/Safari não permite tela cheia de página nem travar a rotação
 * (limitação da Apple) — nesse caso nada acontece e o player usa o
 * botão de tela cheia do próprio vídeo.
 */
export function entrarTelaCheia() {
  try {
    const el = document.documentElement;
    if (el.requestFullscreen && !document.fullscreenElement) {
      el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions)
        .then(() => {
          const o = screen.orientation as ScreenOrientation & { lock?: (m: string) => Promise<void> };
          return o.lock?.('landscape');
        })
        .catch(() => {});
    }
  } catch {
    // sem suporte — segue sem tela cheia
  }
}

export function sairTelaCheia() {
  try {
    (screen.orientation as ScreenOrientation & { unlock?: () => void }).unlock?.();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  } catch {
    // ignora
  }
}
