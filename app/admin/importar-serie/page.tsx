'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { VoltarAdmin } from '@/components/BotaoTresD';
import { AreaRestrita } from '@/components/AreaRestrita';
import { supabaseBrowser } from '@/lib/supabase/client';

export default function ImportarSeriePage() {
  const router = useRouter();
  const [ok, setOk] = useState<boolean | null>(null);
  const [serie, setSerie] = useState('');
  const [ano, setAno] = useState('');
  const [tmdbId, setTmdbId] = useState('');
  const [links, setLinks] = useState('');
  const [saida, setSaida] = useState<any>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabaseBrowser.auth.getUser();
      if (!u.user) return router.push('/login');
      const { data: p } = await supabaseBrowser.from('profiles').select('is_admin').eq('id', u.user.id).maybeSingle();
      setOk(!!p?.is_admin);
    })();
  }, [router]);

  const enviar = async (aplicar: boolean) => {
    if (aplicar && !confirm('Cadastrar a série e os episódios agora?')) return;
    setCarregando(true); setErro(''); setSaida(null);
    const r = await fetch('/api/admin/importar-serie', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ serie, ano, tmdbId, links, aplicar }) });
    const d = await r.json().catch(() => ({}));
    setCarregando(false);
    if (!r.ok) return setErro(d.erro || 'Falha.');
    setSaida(d);
  };

  if (ok === null) return null;
  if (!ok) return <AreaRestrita />;
  return (
    <div className="min-h-screen px-6 md:px-10 pt-20 pb-10 max-w-3xl">
      <VoltarAdmin />
      <h1 className="text-3xl font-heading font-bold my-4">Cadastrar série por links</h1>
      <p className="text-sm text-textmuted mb-3">Cole um link do Archive por linha (um por episódio). Temporada e episódio saem do nome do arquivo (S01E02, 1x02); sem isso, vale a ordem das linhas na temporada 1. Capa, sinopse e nomes vêm do TMDB. Primeiro use &ldquo;Conferir&rdquo;.</p>
      <div className="grid gap-2 sm:grid-cols-3 mb-2">
        <input value={serie} onChange={(e) => setSerie(e.target.value)} placeholder="Nome da série" className="sm:col-span-2 bg-card border border-border rounded-card px-3 py-2" />
        <input value={ano} onChange={(e) => setAno(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="Ano (opcional)" className="bg-card border border-border rounded-card px-3 py-2" />
        <input value={tmdbId} onChange={(e) => setTmdbId(e.target.value.replace(/\D/g, ''))} placeholder="TMDB id (opcional)" className="bg-card border border-border rounded-card px-3 py-2" />
      </div>
      <textarea value={links} onChange={(e) => setLinks(e.target.value)} rows={8} placeholder="https://archive.org/download/.../Serie.S01E01.mp4" className="w-full bg-card border border-border rounded-card p-3 text-sm font-mono" />
      <div className="flex gap-3 my-3">
        <button disabled={carregando || !serie.trim() || !links.trim()} onClick={() => enviar(false)} className="focusable bg-white/10 border border-border rounded-card px-5 py-2 text-sm disabled:opacity-50">Conferir</button>
        <button disabled={carregando || !serie.trim() || !links.trim()} onClick={() => enviar(true)} className="focusable bg-gold text-black font-bold rounded-card px-5 py-2 text-sm disabled:opacity-50">Cadastrar</button>
      </div>
      {erro && <p className="text-red-400 text-sm">{erro}</p>}
      {saida && (
        <div className="bg-panel rounded p-3 text-sm">
          <p className="font-bold">{saida.resumo.serie}{saida.resumo.jaExiste ? ' (já existe: só entram episódios novos)' : ''} · {saida.resumo.episodios} episódio(s) · temporadas {saida.resumo.temporadas.join(', ')}</p>
          {!saida.resumo.tmdbId && <p className="text-gold">Sem dados do TMDB: informe o TMDB id para completar capa e sinopse.</p>}
          {saida.aplicado ? <p className="mt-2">Gravados: {saida.gravados}</p> : <ul className="mt-2 text-white/70">{saida.previa.map((p: string) => <li key={p}>{p}</li>)}</ul>}
          {saida.log?.length > 0 && <ul className="mt-2 text-white/60">{saida.log.map((l: string) => <li key={l}>{l}</li>)}</ul>}
        </div>
      )}
    </div>
  );
}
