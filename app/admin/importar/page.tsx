'use client';

import { useEffect, useState } from 'react';
import { VoltarAdmin } from '@/components/BotaoTresD';
import { AreaRestrita } from '@/components/AreaRestrita';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';

export default function ImportarPage() {
  const router = useRouter();
  const [ok, setOk] = useState<boolean | null>(null);
  const [texto, setTexto] = useState('');
  const [saida, setSaida] = useState<{ linha: string; status: string; titulo?: string }[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    (async () => {
      const { data: u } = await supabaseBrowser.auth.getUser();
      if (!u.user) return router.push('/login');
      const { data: p } = await supabaseBrowser.from('profiles').select('is_admin').eq('id', u.user.id).maybeSingle();
      setOk(!!p?.is_admin);
    })();
  }, [router]);

  const enviar = async (aplicar: boolean) => {
    setCarregando(true);
    setErro('');
    const res = await fetch('/api/admin/importar', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ texto, aplicar })
    });
    const d = await res.json().catch(() => ({}));
    setCarregando(false);
    if (!res.ok) return setErro(d.erro || 'Falha na importação.');
    setSaida(d.saida || []);
  };

  if (ok === null) return null;
  if (!ok) return <AreaRestrita />;
  return (
    <div className="min-h-screen px-6 md:px-10 pt-20 pb-10 max-w-3xl">
      <VoltarAdmin />
      <h1 className="text-3xl font-heading font-bold my-4">Importar filmes em lote</h1>
      <p className="text-sm text-textmuted mb-3">
        Uma linha por filme: <code>titulo;ano;link do vídeo;tmdb_id (opcional)</code>. Capa, sinopse, duração, gênero e nota vêm do TMDB.
        Ou apenas o link do Archive (uma linha só com a URL): título e ano saem do nome do arquivo. Até 25 linhas por vez. Primeiro use &ldquo;Conferir&rdquo; (não grava nada).
      </p>
      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        rows={8}
        placeholder="Conduzindo Miss Daisy;1989;https://archive.org/download/.../arquivo.mp4"
        className="w-full bg-card border border-border rounded-card p-3 text-sm font-mono"
      />
      <div className="flex gap-3 my-3">
        <button disabled={carregando || !texto.trim()} onClick={() => enviar(false)} className="focusable bg-white/10 border border-border rounded-card px-5 py-2 text-sm disabled:opacity-50">
          Conferir
        </button>
        <button disabled={carregando || !texto.trim()} onClick={() => enviar(true)} className="focusable bg-accent text-white rounded-card px-5 py-2 text-sm disabled:opacity-50">
          Cadastrar
        </button>
      </div>
      {erro && <p className="text-red-400 text-sm">{erro}</p>}
      <ul className="flex flex-col gap-2 text-sm">
        {saida.map((s, i) => (
          <li key={i} className="bg-panel rounded p-3">
            <b>{s.titulo || s.linha}</b>
            <div className="text-textmuted">{s.status}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
