import { supabasePublic } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

// Página de status para a família: "tudo funcionando" ou "em manutenção".
export default async function StatusPage() {
  const inicio = Date.now();
  const { error, count } = await supabasePublic.from('cinema').select('id', { count: 'estimated', head: true });
  const ms = Date.now() - inicio;
  const ok = !error;
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
      <div className={`w-6 h-6 rounded-full ${ok ? 'bg-green-500' : 'bg-red-500'}`} />
      <h1 className="text-[clamp(1.5rem,3vw,3rem)] font-heading font-bold">{ok ? 'Tudo funcionando' : 'Em manutenção'}</h1>
      <p className="text-white/70">{ok ? `Catálogo respondendo em ${ms} ms${count ? ` · cerca de ${count} filmes` : ''}.` : 'O catálogo não está respondendo agora. Tente de novo em alguns minutos.'}</p>
    </div>
  );
}
