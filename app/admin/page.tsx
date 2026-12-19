'use client';

import { useEffect, useState } from 'react';
import { AreaRestrita } from '@/components/AreaRestrita';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';
import type { Profile } from '@/lib/types';

// Agente de administração: tela restrita (só quem tem profiles.is_admin
// = true) para gerenciar quem tem acesso, sem precisar mexer direto no
// Supabase Studio.
export default function AdminPage() {
  const [perfis, setPerfis] = useState<Profile[]>([]);
  const [autorizado, setAutorizado] = useState<boolean | null>(null);
  const router = useRouter();
  const [alertaErros, setAlertaErros] = useState(0);

  useEffect(() => {
    (async () => {
      const { data: userData } = await supabaseBrowser.auth.getUser();
      if (!userData.user) {
        router.push('/login');
        return;
      }
      const { data: perfil } = await supabaseBrowser
        .from('profiles')
        .select('*')
        .eq('id', userData.user.id)
        .maybeSingle();

      if (!perfil?.is_admin) {
        setAutorizado(false);
        return;
      }
      setAutorizado(true);
      const { data } = await supabaseBrowser.from('profiles').select('*');
      setPerfis(data || []);
      const { data: er } = await supabaseBrowser.from('erros_player').select('content_id').gte('criado_em', new Date(Date.now() - 86400000).toISOString()).limit(300);
      const c = new Map<string, number>();
      (er || []).forEach((x: any) => c.set(x.content_id, (c.get(x.content_id) || 0) + 1));
      setAlertaErros(Array.from(c.values()).filter((n) => n >= 3).length);
    })();
  }, [router]);

  const atualizar = async (id: string, campo: 'is_admin' | 'is_child', valor: boolean) => {
    await supabaseBrowser.from('profiles').update({ [campo]: valor }).eq('id', id);
    setPerfis((prev) => prev.map((p) => (p.id === id ? { ...p, [campo]: valor } : p)));
  };

  if (autorizado === null) return null;

  if (!autorizado) {
    return (
      <AreaRestrita />
    );
  }

  return (
    <div className="px-6 pt-10 pb-10">
      <h1 className="text-xl font-medium mb-2">Usuários autorizados</h1>
      <Link href="/admin/programacao" className="text-[0.75rem] text-white underline mb-2 inline-block">
        Programar seções (data e hora)
      </Link>
      <br />
      <Link href="/admin/catalogo" className="text-[0.75rem] text-white underline mb-2 inline-block">
        Saúde do catálogo (capas, links, duplicados)
      </Link>
      <br />
      <Link href="/admin/importar" className="text-[0.75rem] text-white underline mb-2 inline-block">
        Importar filmes em lote
      </Link>
      <br />
      <button
        onClick={async () => {
          const r = await fetch('/api/avisos?teste=1');
          const j = await r.json().catch(() => ({}));
          alert(r.ok ? `Aparelhos cadastrados: ${j.aparelhos ?? 0}\nEnviados: ${j.enviados ?? 0}\n${j.falhas?.length ? 'Falhas: ' + j.falhas.join(', ') + '\n' : ''}${j.erroBanco ? 'Erro: ' + j.erroBanco : ''}${j.ignorado ? 'Chaves de aviso não configuradas na Vercel.' : ''}` : (j.erro || 'Falhou'));
        }}
        className="text-[0.75rem] text-white underline mb-2 inline-block"
      >
        Enviar aviso de teste (último título)
      </button>
      <br />
      {alertaErros > 0 && (
        <Link href="/admin/erros" className="block mb-3 border border-red-500 bg-red-500/10 rounded-card px-3 py-2 text-[0.875rem] text-red-300">
          ⚠ {alertaErros} título(s) com vários erros nas últimas 24 h — toque para ver
        </Link>
      )}
      <Link href="/admin/aovivo" className="text-[0.75rem] text-white underline mb-2 inline-block">
        Quem está assistindo agora
      </Link>
      <br />
      <Link href="/admin/relatorio" className="text-[0.75rem] text-white underline mb-2 inline-block">
        Relatório da semana
      </Link>
      <br />
      <Link href="/admin/estatisticas" className="text-[0.75rem] text-white underline mb-2 inline-block">
        Mais assistidos (estatísticas)
      </Link>
      <br />
      <Link href="/admin/editar" className="text-[0.75rem] text-white underline mb-2 inline-block">
        Editar título (capa, sinopse, link, abertura)
      </Link>
      <br />
      <Link href="/admin/pedidos" className="text-[0.75rem] text-white underline mb-2 inline-block">
        Pedidos de títulos
      </Link>
      <br />
      <Link href="/admin/erros" className="text-[0.75rem] text-white underline mb-2 inline-block">
        Erros do player (o que está falhando)
      </Link>
      <br />
      <Link href="/admin/secoes" className="text-[0.75rem] text-white underline mb-6 inline-block">
        Gerenciar seções da Home →
      </Link>
      <div className="flex flex-col gap-2 mt-4">
        {perfis.map((p) => (
          <div
            key={p.id}
            className="flex items-center justify-between bg-panel rounded-card px-4 py-3"
          >
            <div>
              <p className="text-sm">{p.username || p.full_name}</p>
              <p className="text-[0.6875rem] text-textmuted">
                Classificação máxima: {p.content_rating_limit}
              </p>
            </div>
            <div className="flex gap-4 text-[0.75rem]">
              <label className="flex items-center gap-1.5 text-textmuted">
                <input
                  type="checkbox"
                  checked={p.is_admin}
                  onChange={(e) => atualizar(p.id, 'is_admin', e.target.checked)}
                />
                Admin
              </label>
              <label className="flex items-center gap-1.5 text-textmuted">
                <input
                  type="checkbox"
                  checked={p.is_child}
                  onChange={(e) => atualizar(p.id, 'is_child', e.target.checked)}
                />
                Modo infantil
              </label>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
