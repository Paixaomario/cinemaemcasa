import { NextResponse } from 'next/server';
import { supabasePublic } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

// Chamada 1x por dia pelo cron da Vercel (vercel.json). Faz UMA consulta
// mínima ao Supabase — isso evita que o projeto gratuito seja pausado
// por inatividade (pausa após ~1 semana sem uso).
export async function GET() {
  const { error } = await supabasePublic.from('cinema').select('id').limit(1);
  return NextResponse.json({ ok: !error });
}
