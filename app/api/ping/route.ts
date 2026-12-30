import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

// Batimento: uma consulta mínima ao Supabase. Chamado todo dia pelo agendamento do banco e por monitores
// externos (UptimeRobot). Mantém o projeto ativo (o plano grátis pausa após ~7 dias sem uso) e mostra se está de pé.
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return NextResponse.json({ ok: false, motivo: 'sem configuração' }, { status: 500 });
  const t = Date.now();
  const { error } = await createClient(url, anon, { auth: { persistSession: false } }).from('cinema').select('id').limit(1);
  if (error) return NextResponse.json({ ok: false, erro: error.message }, { status: 503 });
  return NextResponse.json({ ok: true, ms: Date.now() - t });
}
