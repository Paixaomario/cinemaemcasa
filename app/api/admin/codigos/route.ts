import { NextResponse } from 'next/server';
import { randomInt } from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { souAdmin } from '@/lib/adminServidor';
import { supabaseServer } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

// Códigos de convite (só administradores). Letras e números sem ambiguidade (sem 0/O, 1/I/L).
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const gerar = () => Array.from({ length: 8 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');

function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) return null;
  return createClient(url, chave, { auth: { persistSession: false } });
}

export async function GET() {
  if (!(await souAdmin())) return NextResponse.json({ erro: 'Acesso negado.' }, { status: 403 });
  const db = admin();
  if (!db) return NextResponse.json({ erro: 'Falta SUPABASE_SERVICE_ROLE_KEY.' }, { status: 503 });
  const { data, error } = await db.from('codigos_convite').select('id,codigo,nota,usos_max,usos,expira_em,revogado,criado_em').order('criado_em', { ascending: false }).limit(100);
  if (error) return NextResponse.json({ erro: 'Não foi possível listar.' }, { status: 500 });
  return NextResponse.json({ codigos: data });
}

export async function POST(req: Request) {
  if (!(await souAdmin())) return NextResponse.json({ erro: 'Acesso negado.' }, { status: 403 });
  const db = admin();
  if (!db) return NextResponse.json({ erro: 'Falta SUPABASE_SERVICE_ROLE_KEY.' }, { status: 503 });
  const corpo = (await req.json().catch(() => ({}))) as { nota?: string; usos_max?: number; dias?: number };
  const usos = Math.min(50, Math.max(1, Math.floor(Number(corpo.usos_max) || 1)));
  const dias = Math.floor(Number(corpo.dias) || 0);
  const { data: quem } = await supabaseServer.auth.getUser();
  for (let t = 0; t < 5; t++) {
    const { data, error } = await db
      .from('codigos_convite')
      .insert({
        codigo: gerar(),
        nota: String(corpo.nota || '').trim().slice(0, 80) || null,
        usos_max: usos,
        expira_em: dias > 0 ? new Date(Date.now() + Math.min(dias, 365) * 86_400_000).toISOString() : null,
        criado_por: quem.user?.id ?? null
      })
      .select('id,codigo,nota,usos_max,usos,expira_em,revogado,criado_em')
      .single();
    if (!error) return NextResponse.json({ codigo: data });
    if (!/duplicate|unique/i.test(error.message)) break;
  }
  return NextResponse.json({ erro: 'Não foi possível gerar o código.' }, { status: 500 });
}

// Cancelar um código (ele deixa de valer na hora; contas já criadas com ele continuam).
export async function PATCH(req: Request) {
  if (!(await souAdmin())) return NextResponse.json({ erro: 'Acesso negado.' }, { status: 403 });
  const db = admin();
  if (!db) return NextResponse.json({ erro: 'Falta SUPABASE_SERVICE_ROLE_KEY.' }, { status: 503 });
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ erro: 'Código inválido.' }, { status: 400 });
  const { error } = await db.from('codigos_convite').update({ revogado: true }).eq('id', id);
  if (error) return NextResponse.json({ erro: 'Não foi possível cancelar.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
