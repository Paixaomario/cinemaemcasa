import { NextResponse } from 'next/server';
import { souAdmin } from '@/lib/adminServidor';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Confere se os links de vídeo respondem (HEAD, 6s). Só administradores.
// Recebe no máximo 30 por chamada para ficar dentro do limite de tempo gratuito.
export async function POST(req: Request) {
  if (!(await souAdmin())) return NextResponse.json({ erro: 'Acesso negado.' }, { status: 403 });
  const { itens } = (await req.json()) as { itens: { id: number; url: string }[] };
  const lista = (itens || []).slice(0, 30);
  const resultados: { id: number; ok: boolean; status: number }[] = [];
  const fila = [...lista];
  const trabalhador = async () => {
    while (fila.length) {
      const it = fila.shift()!;
      try {
        const alvo = it.url.replace(/^http:/, 'https:');
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 6000);
        let r = await fetch(alvo, { method: 'HEAD', signal: ctrl.signal, redirect: 'follow' });
        if (r.status === 405 || r.status === 403) r = await fetch(alvo, { headers: { Range: 'bytes=0-0' }, signal: ctrl.signal });
        clearTimeout(t);
        resultados.push({ id: it.id, ok: r.status < 400, status: r.status });
      } catch {
        resultados.push({ id: it.id, ok: false, status: 0 });
      }
    }
  };
  await Promise.all([trabalhador(), trabalhador(), trabalhador(), trabalhador(), trabalhador(), trabalhador()]);
  return NextResponse.json({ resultados });
}
