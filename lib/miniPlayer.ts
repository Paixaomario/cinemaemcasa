export interface MiniEstado { src: string; t: number; titulo: string; href: string }
export const EVENTO_MINI = 'cec-mini';
export function abrirMini(e: MiniEstado) {
  try { sessionStorage.setItem('cec-mini', JSON.stringify(e)); } catch { /* sem armazenamento */ }
  window.dispatchEvent(new CustomEvent(EVENTO_MINI, { detail: e }));
}
export function fecharMini() {
  try { sessionStorage.removeItem('cec-mini'); } catch { /* ok */ }
  window.dispatchEvent(new CustomEvent(EVENTO_MINI, { detail: null }));
}
