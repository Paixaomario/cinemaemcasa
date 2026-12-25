/**
 * Auto-manutenção do aparelho. NUNCA apaga login, perfil, preferências nem progresso:
 * só o cache de arquivos do site (Cache Storage) e o service worker antigo — o que causa "versão velha / tela travada".
 * Custo para o plano gratuito: praticamente zero (o navegador baixa de novo só o que precisar, uma vez por versão nova).
 */
export const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID || 'dev';

export async function limparCachesEAtualizar(): Promise<void> {
  try {
    if ('caches' in window) {
      const nomes = await caches.keys();
      await Promise.all(nomes.map((n) => caches.delete(n)));
    }
  } catch { /* ok */ }
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(() => undefined)));
    }
  } catch { /* ok */ }
}
