'use client';

// Registra erros do aparelho na nossa tabela (erros_cliente) para achar a causa real depois.
// Usa fetch direto (sem depender do restante do app, que pode ser justamente o que falhou).
// Limites: 1 registro por mensagem por sessão e no máximo 5 por sessão; o banco ainda limita 300/dia.
const vistos = new Set<string>();

export function registrarErroCliente(onde: string, erro: unknown): void {
  try {
    const e = erro as { message?: string; stack?: string; digest?: string } | undefined;
    const mensagem = String(e?.message || erro || 'erro').slice(0, 400) + (e?.digest ? ` [${e.digest}]` : '');
    if (vistos.has(mensagem) || vistos.size >= 5) return;
    vistos.add(mensagem);
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !chave) return;
    fetch(`${url}/rest/v1/rpc/registrar_erro_cliente`, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', apikey: chave, Authorization: `Bearer ${chave}` },
      body: JSON.stringify({
        p_onde: onde,
        p_mensagem: mensagem,
        p_pilha: String(e?.stack || ''),
        p_rota: typeof location !== 'undefined' ? location.pathname : '',
        p_aparelho: typeof navigator !== 'undefined' ? navigator.userAgent : ''
      })
    }).catch(() => undefined);
  } catch { /* nunca pode falhar */ }
}
