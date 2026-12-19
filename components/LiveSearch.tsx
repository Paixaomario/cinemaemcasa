'use client';

import { useEffect, useState } from 'react';
import { perfilIdAtual } from '@/lib/perfilAtivo';
import { supabaseBrowser } from '@/lib/supabase/client';
import { SearchResultsGrid } from './SearchResultsGrid';
import { filtroAdultoCliente, contemTermoAdulto } from '@/lib/kidsMode';
import type { SearchCatalogItem } from '@/lib/types';

// Agente de Busca: pesquisa em tempo real — a cada tecla digitada (com
// pequeno debounce de 300ms para não disparar uma consulta por letra),
// os resultados aparecem abaixo sem precisar enviar formulário nem
// recarregar a página.
export function LiveSearch() {
  const [termo, setTermo] = useState('');
  const [resultados, setResultados] = useState<SearchCatalogItem[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [ouvindo, setOuvindo] = useState(false);
  const [temVoz, setTemVoz] = useState(false);
  const [tipo, setTipo] = useState<'todos' | 'movie' | 'series'>('todos');
  const [anoMin, setAnoMin] = useState('');
  const [notaMin, setNotaMin] = useState('');
  const [genero, setGenero] = useState('');
  const [recentes, setRecentes] = useState<string[]>([]);
  const [foco, setFoco] = useState(false);
  const chaveRecentes = () => `buscas_recentes_${perfilIdAtual()}`;

  useEffect(() => {
    try {
      setRecentes(JSON.parse(localStorage.getItem(chaveRecentes()) || '[]'));
    } catch {
      setRecentes([]);
    }
  }, []);

  const guardarBusca = (t: string) => {
    const limpo = t.trim();
    if (limpo.length < 3) return;
    setRecentes((r) => {
      const novo = [limpo, ...r.filter((x) => x.toLowerCase() !== limpo.toLowerCase())].slice(0, 8);
      try { localStorage.setItem(chaveRecentes(), JSON.stringify(novo)); } catch { /* sem armazenamento */ }
      return novo;
    });
  };
  const limparRecentes = () => {
    setRecentes([]);
    try { localStorage.removeItem(chaveRecentes()); } catch { /* ignora */ }
  };
  const sugestoes = recentes.filter((r) => !termo.trim() || (r.toLowerCase().startsWith(termo.trim().toLowerCase()) && r.toLowerCase() !== termo.trim().toLowerCase())).slice(0, 6);
  const temFiltro = tipo !== 'todos' || !!anoMin || !!notaMin || !!genero.trim();

  // Busca por voz (Web Speech API) — só aparece onde o navegador suporta
  // (Chrome/Edge/Android; a maioria das TVs LG não tem: lá use o botão de
  // microfone do controle, que digita no campo).
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    setTemVoz(!!(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  const falar = () => {
    const w = window as unknown as Record<string, any>;
    const Reconhecedor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Reconhecedor || ouvindo) return;
    const rec = new Reconhecedor();
    rec.lang = 'pt-BR';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e: any) => setTermo(String(e.results?.[0]?.[0]?.transcript || '').replace(/[.!?]+$/, ''));
    rec.onend = () => setOuvindo(false);
    rec.onerror = () => setOuvindo(false);
    setOuvindo(true);
    try {
      rec.start();
    } catch {
      setOuvindo(false);
    }
  };

  useEffect(() => {
    const termoAtual = termo.trim();
    if (!termoAtual && !temFiltro) {
      setResultados([]);
      return;
    }

    setBuscando(true);
    const t = setTimeout(async () => {
      // search_catalog não existe no banco: busca direto em filmes e séries
      // (2 consultas leves, 15 resultados de cada).
      const padrao = `%${termoAtual.replace(/[%,()]/g, ' ')}%`;
      const generoPadrao = `%${genero.trim().replace(/[%,()]/g, ' ')}%`;

      let qf = supabaseBrowser
        .from('cinema')
        .select('id,titulo,description,category,year,poster,banner,url,rating')
        .eq('type', 'movie');
      let qs = supabaseBrowser
        .from('series')
        .select('id_n,titulo,descricao,genero,ano,poster,capa,banner,rating');
      if (termoAtual) {
        qf = qf.ilike('titulo', padrao);
        qs = qs.ilike('titulo', padrao);
      }
      if (anoMin) {
        qf = qf.gte('year', Number(anoMin));
        qs = qs.gte('ano', Number(anoMin));
      }
      if (notaMin) {
        qf = qf.gte('rating', Number(notaMin));
        qs = qs.gte('rating', Number(notaMin));
      }
      if (genero.trim()) {
        qf = qf.ilike('category', generoPadrao);
        qs = qs.ilike('genero', generoPadrao);
      }
      // Sem texto digitado, mostra os mais bem avaliados dentro dos filtros.
      if (!termoAtual) {
        qf = qf.order('rating', { ascending: false, nullsFirst: false });
        qs = qs.order('rating', { ascending: false, nullsFirst: false });
      }
      const vazio = Promise.resolve({ data: [] as any[] });
      const [f, sr] = await Promise.all([
        tipo === 'series' ? vazio : qf.limit(15),
        tipo === 'movie' ? vazio : qs.limit(15)
      ]);
      const data: SearchCatalogItem[] = [
        ...(f.data || []).map((x: any) => ({
          id: x.id, source_table: 'cinema', source_id: x.id, tipo: 'movie', titulo: x.titulo,
          descricao: x.description, genero: x.category, ano: x.year, poster: x.poster, banner: x.banner, url: x.url
        })),
        ...(sr.data || []).map((x: any) => ({
          id: x.id_n, source_table: 'series', source_id: x.id_n, tipo: 'series', titulo: x.titulo,
          descricao: x.descricao, genero: x.genero, ano: x.ano, poster: x.poster || x.capa, banner: x.banner, url: null
        }))
      ];
      // Modo infantil (Agente de Perfil): nunca mostra resultado
      // marcado como conteúdo adulto (ver lib/kidsMode.ts).
      const filtrados = filtroAdultoCliente()
        ? (data || []).filter((r) => !contemTermoAdulto(r.genero) && !contemTermoAdulto(r.tipo))
        : data || [];
      setResultados(filtrados);
      setBuscando(false);
      if (filtrados.length > 0) guardarBusca(termoAtual);
    }, 300);

    return () => clearTimeout(t);
  }, [termo, tipo, anoMin, notaMin, genero, temFiltro]);

  return (
    <div className="px-5 pt-6 pb-10">
      <div className="mb-6 max-w-md relative">
        <input
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          onFocus={() => setFoco(true)}
          onBlur={() => setTimeout(() => setFoco(false), 200)}
          onKeyDown={(e) => { if (e.key === 'Enter') guardarBusca(termo); }}
          placeholder="Buscar filmes, séries..."
          aria-label="Buscar filmes e séries"
          autoComplete="off"
          autoFocus
          className="w-full bg-card border border-border rounded-card pl-4 pr-12 py-2.5 text-sm text-white placeholder:text-textmuted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        />
        {buscando && (
          <i className="ti ti-loader-2 animate-spin absolute right-12 top-1/2 -translate-y-1/2 text-textmuted" aria-hidden="true" />
        )}
        {temVoz && (
          <button
            type="button"
            onClick={falar}
            aria-label="Buscar por voz"
            className={`focusable absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center ${
              ouvindo ? 'bg-gold text-black animate-pulse' : 'text-textmuted'
            }`}
          >
            <i className="ti ti-microphone" aria-hidden="true" />
          </button>
        )}
      </div>

      {foco && sugestoes.length > 0 && (
        <div className="mb-4 max-w-md" role="listbox" aria-label="Buscas recentes">
          <div className="flex items-center justify-between text-[0.75rem] text-white/60 mb-1.5">
            <span>{termo.trim() ? 'Sugestões' : 'Buscas recentes'}</span>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={limparRecentes} className="focusable underline">Limpar</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {sugestoes.map((r) => (
              <button key={r} type="button" role="option" aria-selected="false" onMouseDown={(e) => e.preventDefault()} onClick={() => setTermo(r)} className="focusable rounded-full bg-white/10 border border-border px-3 py-1.5 text-[0.8125rem]">
                <i className="ti ti-history mr-1.5 text-white/60" aria-hidden="true" />{r}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 mb-6 max-w-2xl text-[0.8125rem]">
        {([['todos', 'Tudo'], ['movie', 'Filmes'], ['series', 'Séries']] as const).map(([valor, rotulo]) => (
          <button
            key={valor}
            type="button"
            onClick={() => setTipo(valor)}
            aria-pressed={tipo === valor}
            className={`focusable rounded-full px-4 py-1.5 border ${
              tipo === valor ? 'bg-gold text-black border-gold' : 'bg-white/10 text-white border-border'
            }`}
          >
            {rotulo}
          </button>
        ))}
        <input
          value={anoMin}
          onChange={(e) => setAnoMin(e.target.value.replace(/\D/g, '').slice(0, 4))}
          inputMode="numeric"
          placeholder="Ano a partir de"
          className="w-[130px] bg-card border border-border rounded-full px-3 py-1.5 text-white placeholder:text-textmuted"
        />
        <select
          value={notaMin}
          onChange={(e) => setNotaMin(e.target.value)}
          className="bg-card border border-border rounded-full px-3 py-1.5 text-white"
          aria-label="Nota mínima"
        >
          <option value="">Qualquer nota</option>
          <option value="6">Nota 6+</option>
          <option value="7">Nota 7+</option>
          <option value="8">Nota 8+</option>
        </select>
        <input
          value={genero}
          onChange={(e) => setGenero(e.target.value)}
          placeholder="Gênero (ex.: Ação)"
          className="w-[150px] bg-card border border-border rounded-full px-3 py-1.5 text-white placeholder:text-textmuted"
        />
        {temFiltro && (
          <button
            type="button"
            onClick={() => {
              setTipo('todos');
              setAnoMin('');
              setNotaMin('');
              setGenero('');
            }}
            className="focusable text-gold underline"
          >
            Limpar filtros
          </button>
        )}
      </div>

      {(termo.trim() || temFiltro) && !buscando && resultados.length === 0 && (
        <p className="text-sm text-textmuted">
          Nenhum título encontrado para &ldquo;{termo}&rdquo;.{' '}
          <a href="/pedidos" className="focusable text-gold underline">Pedir este título</a>
        </p>
      )}

      <SearchResultsGrid results={resultados} />
    </div>
  );
}
