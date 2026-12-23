export function entrarTelaCheia() {
  try {
    const el = document.documentElement;
    if (el.requestFullscreen && !document.fullscreenElement) {
      el.requestFullscreen({ navigationUI: "hide" } as FullscreenOptions)
        .then(() => {
          const o = screen.orientation as ScreenOrientation & { lock?: (m: string) => Promise<void> };
          return o.lock?.("landscape")?.catch(() => {});
        })
        .catch(() => {});
    }
  } catch {}
}

export function sairTelaCheia() {
  try {
    (screen.orientation as ScreenOrientation & { unlock?: () => void }).unlock?.();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  } catch {}
}
