import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Backup semanal do catálogo (filmes, séries, temporadas, episódios) para o Storage do Supabase
// (bucket privado "backups", plano grátis: 1 GB). Guarda os 8 mais recentes. Chamado pelo pg_cron.
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (segredo && req.headers.get('authorization') !== `Bearer ${segredo}`) return NextResponse.json({ erro: 'Não autorizado.' }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) return NextResponse.json({ ignorado: 'chaves não configuradas' });
  const db = createClient(url, chave, { auth: { persistSession: false } });

  await db.storage.createBucket('backups', { public: false }).catch(() => {});
  const saida: Record<string, unknown[]> = {};
  for (const tabela of ['cinema', 'series', 'temporadas', 'episodios']) {
    const todos: unknown[] = [];
    for (let de = 0; de < 100000; de += 1000) {
      const { data, error } = await db.from(tabela).select('*').range(de, de + 999);
      if (error || !data) break;
      todos.push(...data);
      if (data.length < 1000) break;
    }
    saida[tabela] = todos;
  }
  const nome = `catalogo-${new Date().toISOString().slice(0, 10)}.json`;
  const corpo = JSON.stringify({ gerado_em: new Date().toISOString(), ...saida });
  const { error } = await db.storage.from('backups').upload(nome, new Blob([corpo], { type: 'application/json' }), { upsert: true });
  if (error) return NextResponse.json({ ok: false, erro: error.message }, { status: 500 });

  const { data: lista } = await db.storage.from('backups').list('', { limit: 100, sortBy: { column: 'name', order: 'desc' } });
  const antigos = (lista || []).slice(8).map((f) => f.name);
  if (antigos.length) await db.storage.from('backups').remove(antigos);
  return NextResponse.json({ ok: true, arquivo: nome, filmes: saida.cinema.length, series: saida.series.length, episodios: saida.episodios.length });
}
