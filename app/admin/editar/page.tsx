'use client';

import { useEffect, useState } from 'react';
import { VoltarAdmin } from '@/components/BotaoTresD';
import { AreaRestrita } from '@/components/AreaRestrita';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';

type Tipo = 'cinema' | 'series';
interface Linha { [k: string]: any }

// Campos editáveis por tabela (rótulo, coluna)
const CAMPOS: Record<Tipo, { rotulo: string; col: string; grande?: boolean }[]> = {
  cinema: [
    { rotulo: 'Título', col: 'titulo' },
    { rotulo: 'Sinopse', col: 'description', grande: true },
    { rotulo: 'Categorias (separadas por vírgula)', col: 'category' },
    { rotulo: 'Ano', col: 'year' },
    { rotulo: 'Link do vídeo (url)', col: 'url' },
    { rotulo: 'Trailer', col: 'trailer' },
    { rotulo: 'Capa (poster)', col: 'poster' },
    { rotulo: 'Banner', col: 'banner' },
    { rotulo: 'Fundo (backdrop)', col: 'backdrop' }
  ],
  series: [
    { rotulo: 'Título', col: 'titulo' },
    { rotulo: 'Sinopse', col: 'descricao', grande: true },
    { rotulo: 'Gênero', col: 'genero' },
    { rotulo: 'Ano', col: 'ano' },
    { rotulo: 'Trailer', col: 'trailer' },
    { rotulo: 'Capa', col: 'capa' },
    { rotulo: 'Banner', col: 'banner' }
  ]
};

export default function EditarTituloPage() {
  const router = useRouter();
  const [ok, setOk] = useState<boolean | null>(null);
  const [tipo, setTipo] = useState<Tipo>('cinema');
  const [busca, setBusca] = useState('');
  const [achados, setAchados] = useState<Linha[]>([]);
  const [item, setItem] = useState<Linha | null>(null);
  const [msg, setMsg] = useState('');
  const [aberIni, setAberIni] = useState('');
  const [aberFim, setAberFim] = useState('');
  const [legPt, setLegPt] = useState('');
  const [audPt, setAudPt] = useState('');

  useEffect(() => {
    (async () => {
      const { data: u } = await supabaseBrowser.auth.getUser();
      if (!u.user) return router.push('/login');
      const { data: p } = await supabaseBrowser.from('profiles').select('is_admin').eq('id', u.user.id).maybeSingle();
      setOk(!!p?.is_admin);
    })();
  }, [router]);

  const idCol = tipo === 'cinema' ? 'id' : 'id_n';

  const procurar = async () => {
    setMsg('');
    if (busca.trim().length < 2) return;
    let q = supabaseBrowser.from(tipo).select(tipo === 'cinema' ? 'id,titulo,year' : 'id_n,titulo,ano').ilike('titulo', `%${busca.trim().replace(/[%,()]/g, ' ')}%`).limit(15);
    if (tipo === 'cinema') q = q.eq('type', 'movie');
    const { data } = await q;
    setAchados(data || []);
  };

  const abrir = async (id: number) => {
    const { data } = await supabaseBrowser.from(tipo).select('*').eq(idCol, id).maybeSingle();
    setItem(data);
    setMsg('');
    setAberIni('');
    setAberFim('');
    setLegPt(data?.subtitles?.pt || '');
    setAudPt(data?.audio_tracks?.pt || '');
    if (tipo === 'series' && data) {
      const { data: m } = await supabaseBrowser.from('marcas_abertura').select('inicio,fim').eq('serie_id', id).maybeSingle();
      if (m) { setAberIni(String(m.inicio)); setAberFim(String(m.fim)); }
    }
  };

  const salvar = async () => {
    if (!item) return;
    const mudancas: Linha = {};
    CAMPOS[tipo].forEach(({ col }) => {
      const v = item[col];
      mudancas[col] = v === '' || v === undefined ? null : (col === 'year' || col === 'ano') ? Number(v) || null : v;
    });
    if (tipo === 'cinema') {
      // legenda/áudio em português: junta ao que já existe (outros idiomas ficam intactos)
      const junta = (atual: any, url: string) => {
        const o = { ...(atual && typeof atual === 'object' ? atual : {}) } as Record<string, string>;
        if (url.trim()) o.pt = url.trim(); else delete o.pt;
        return o;
      };
      mudancas.subtitles = junta(item.subtitles, legPt);
      mudancas.audio_tracks = junta(item.audio_tracks, audPt);
    }
    const { error } = await supabaseBrowser.from(tipo).update(mudancas).eq(idCol, item[idCol]);
    setMsg(error ? `Não salvou: ${error.message} (rode supabase/MELHORIAS-3.sql)` : 'Salvo!');
  };

  const salvarAbertura = async () => {
    if (!item) return;
    const fim = Number(aberFim);
    if (!fim) {
      await supabaseBrowser.from('marcas_abertura').delete().eq('serie_id', item.id_n);
      return setMsg('Marcas da abertura removidas (volta à estimativa).');
    }
    const { error } = await supabaseBrowser.from('marcas_abertura').upsert({ serie_id: item.id_n, inicio: Number(aberIni) || 0, fim, atualizado_em: new Date().toISOString() });
    setMsg(error ? `Não salvou a abertura: ${error.message}` : 'Abertura salva!');
  };

  if (ok === null) return <p className="p-6 text-white/60 text-sm">Carregando…</p>;
  if (!ok) return <AreaRestrita />;

  return (
    <div className="px-6 pt-10 pb-24 max-w-[760px]">
      <VoltarAdmin />
      <h1 className="text-xl font-medium my-3">Editar título</h1>
      <div className="flex gap-2 mb-3">
        {(['cinema', 'series'] as Tipo[]).map((t) => (
          <button key={t} onClick={() => { setTipo(t); setAchados([]); setItem(null); }} className={`focusable rounded-full px-4 py-1.5 text-[0.8125rem] border ${tipo === t ? 'bg-accent border-accent' : 'border-border'}`}>
            {t === 'cinema' ? 'Filmes' : 'Séries'}
          </button>
        ))}
      </div>
      <div className="flex gap-2 mb-4">
        <input value={busca} onChange={(e) => setBusca(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && procurar()} placeholder="Digite parte do título" aria-label="Buscar título para editar" className="flex-1 bg-card border border-border rounded-card px-3 py-2 text-sm" />
        <button onClick={procurar} className="focusable bg-accent rounded-card px-4 text-sm">Buscar</button>
      </div>
      <ul className="mb-6 flex flex-col gap-1">
        {achados.map((a) => (
          <li key={a[idCol]}>
            <button onClick={() => abrir(a[idCol])} className="focusable w-full text-left bg-card border border-border rounded-card px-3 py-2 text-sm">
              {a.titulo} <span className="text-white/50">({a.year || a.ano || 's/ano'}) · id {a[idCol]}</span>
            </button>
          </li>
        ))}
      </ul>

      {item && (
        <div className="flex flex-col gap-3">
          {CAMPOS[tipo].map(({ rotulo, col, grande }) => (
            <label key={col} className="text-[0.75rem] text-white/70 flex flex-col gap-1">
              {rotulo}
              {grande ? (
                <textarea rows={4} value={item[col] ?? ''} onChange={(e) => setItem({ ...item, [col]: e.target.value })} className="bg-card border border-border rounded-card px-3 py-2 text-sm text-white" />
              ) : (
                <input value={item[col] ?? ''} onChange={(e) => setItem({ ...item, [col]: e.target.value })} className="bg-card border border-border rounded-card px-3 py-2 text-sm text-white" />
              )}
            </label>
          ))}
          {tipo === 'cinema' && (
            <>
              <label className="text-[0.75rem] text-white/70 flex flex-col gap-1">
                Legenda em português (link .vtt) — vazio remove
                <input value={legPt} onChange={(e) => setLegPt(e.target.value)} placeholder="https://…/arquivo.vtt" className="bg-card border border-border rounded-card px-3 py-2 text-sm text-white" />
              </label>
              <label className="text-[0.75rem] text-white/70 flex flex-col gap-1">
                Áudio em português (link do arquivo de áudio) — vazio remove
                <input value={audPt} onChange={(e) => setAudPt(e.target.value)} placeholder="https://…/audio.mp3" className="bg-card border border-border rounded-card px-3 py-2 text-sm text-white" />
              </label>
            </>
          )}
          <button onClick={salvar} className="focusable bg-accent rounded-card px-5 py-2.5 text-sm font-medium self-start">Salvar alterações</button>

          {tipo === 'series' && (
            <fieldset className="border border-border rounded-card p-3 mt-2">
              <legend className="px-1 text-[0.75rem] text-white/60">Abertura da série (em segundos)</legend>
              <p className="text-[0.75rem] text-white/60 mb-2">Vale para todos os episódios. Ex.: começa em 0 e termina em 95. Deixe o fim vazio para voltar à estimativa.</p>
              <div className="flex gap-2 items-center">
                <input value={aberIni} onChange={(e) => setAberIni(e.target.value)} placeholder="início" inputMode="numeric" aria-label="Início da abertura" className="w-24 bg-card border border-border rounded-card px-3 py-2 text-sm" />
                <input value={aberFim} onChange={(e) => setAberFim(e.target.value)} placeholder="fim" inputMode="numeric" aria-label="Fim da abertura" className="w-24 bg-card border border-border rounded-card px-3 py-2 text-sm" />
                <button onClick={salvarAbertura} className="focusable bg-accent rounded-card px-4 py-2 text-sm">Salvar abertura</button>
              </div>
            </fieldset>
          )}
        </div>
      )}
      {msg && <p role="status" className="mt-4 text-sm text-gold">{msg}</p>}
    </div>
  );
}
