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
  const [duracao, setDuracao] = useState<'' | 'curto' | 'medio' | 'longo'>('');
  const [comLegenda, setComLegenda] = useState(false);
  const [noElenco, setNoElenco] = useState(false);
  const [avisoBusca, setAvisoBusca] = useState('');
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
  // Ano: AAAA (exato) ou AA (procura 19AA e 20AA).
  const anosFiltro = ((): number[] | null => {
    if (/^\d{4}$/.test(anoMin)) return [Number(anoMin)];
    if (/^\d{2}$/.test(anoMin)) return [1900 + Number(anoMin), 2000 + Number(anoMin)];
    return null;
  })();
  const anoIncompleto = !!anoMin && !anosFiltro; // 1 ou 3 dígitos: ainda digitando
  const temFiltro = tipo !== 'todos' || !!anoMin || !!notaMin || !!genero.trim() || !!duracao || comLegenda;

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
    if ((!termoAtual && !temFiltro) || anoIncompleto) {
      setResultados([]);
      setBuscando(false);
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
        .select('id,titulo,description,category,year,poster,banner,url,rating,duration,subtitles')
        .eq('type', 'movie');
      let qs = supabaseBrowser
        .from('series')
        .select('id_n,titulo,descricao,genero,ano,poster,capa,banner,rating');
      const numerico = /^\d{2}$|^\d{4}$/.test(termoAtual);
      if (termoAtual && numerico && !anosFiltro) {
        // "2023" ou "23": procura pelo ano (e, com 4 dígitos, também no nome, como em "1917")
        const anos = termoAtual.length === 4 ? [Number(termoAtual)] : [1900 + Number(termoAtual), 2000 + Number(termoAtual)];
        if (termoAtual.length === 4) {
          qf = qf.or(`titulo.ilike.${padrao},year.in.(${anos.join(',')})`);
          qs = qs.or(`titulo.ilike.${padrao},ano.in.(${anos.join(',')})`);
        } else {
          qf = qf.in('year', anos);
          qs = qs.in('ano', anos);
        }
      } else if (termoAtual && noElenco) {
        // Ator/atriz: procura o nome dentro do elenco do filme (séries não têm elenco gravado).
        qf = qf.filter('elenco::text', 'ilike', padrao);
      } else if (termoAtual) {
        qf = qf.ilike('titulo', padrao);
        qs = qs.ilike('titulo', padrao);
      }
      if (anosFiltro) {
        qf = qf.in('year', anosFiltro);
        qs = qs.in('ano', anosFiltro);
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
        tipo === 'series' ? vazio : qf.limit(duracao || comLegenda ? 60 : 15),
        tipo === 'movie' || noElenco ? vazio : qs.limit(15)
      ]);
      setAvisoBusca((f as any).error && noElenco ? 'A busca por ator não está disponível neste banco.' : '');
      const minutos = (d: unknown) => {
        const t = String(d ?? '').toLowerCase();
        const h = t.match(/(\d+)\s*h/); const m = t.match(/(\d+)\s*m/);
        if (h || m) return (h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0);
        const n = t.match(/^\s*(\d{2,3})\s*$/); return n ? Number(n[1]) : null;
      };
      const filmesOk = (f.data || []).filter((x: any) => {
        if (comLegenda && !(x.subtitles && Object.keys(x.subtitles).length)) return false;
        if (duracao) {
          const mm = minutos(x.duration);
          if (mm === null) return false;
          if (duracao === 'curto' && mm > 95) return false;
          if (duracao === 'medio' && (mm <= 95 || mm > 130)) return false;
          if (duracao === 'longo' && mm <= 130) return false;
        }
        return true;
      }).slice(0, 15);
      const data: SearchCatalogItem[] = [
        ...filmesOk.map((x: any) => ({
          id: x.id, source_table: 'cinema', source_id: x.id, tipo: 'movie', titulo: x.titulo,
          descricao: x.description, genero: x.category, ano: x.year, poster: x.poster, banner: x.banner, url: x.url
        })),
        ...(duracao || comLegenda ? [] : (sr.data || [])).map((x: any) => ({
          id: x.id_n, source_table: 'series', source_id: x.id_n, tipo: 'series', titulo: x.titulo,
          descricao: x.descricao, genero: x.genero, ano: x.ano, poster: x.poster || x.capa, banner: x.banner, url: null
        }))
      ];
      // Modo infantil (Agente de Perfil): nunca mostra resultado
      // marcado como conteúdo adulto (ver lib/kidsMode.ts).
      const filtrados = filtroAdultoCliente()
        ? (data || []).filter((r) => !contemTermoAdulto(r.genero) && !contemTermoAdulto(r.tipo))
        : data || [];
      let finais = filtrados;
      // Nada achado: tenta de novo tolerando erro de digitação ("vingadors" → Vingadores).
      if (finais.length === 0 && termoAtual.length >= 3 && !noElenco && !temFiltro && !numerico) {
        try {
          const { data: ap } = await supabaseBrowser.rpc('busca_aproximada', { p_termo: termoAtual });
          const lista = (ap || []) as { tabela: string; ref_id: number }[];
          const idsF = lista.filter((x) => x.tabela === 'cinema').map((x) => x.ref_id);
          const idsS = lista.filter((x) => x.tabela === 'series').map((x) => x.ref_id);
          const [rf, rs] = await Promise.all([
            idsF.length ? supabaseBrowser.from('cinema').select('id,titulo,description,category,year,poster,banner,url').in('id', idsF) : Promise.resolve({ data: [] as any[] }),
            idsS.length ? supabaseBrowser.from('series').select('id_n,titulo,descricao,genero,ano,poster,capa,banner').in('id_n', idsS) : Promise.resolve({ data: [] as any[] })
          ]);
          const aprox: SearchCatalogItem[] = [
            ...(rf.data || []).map((x: any) => ({ id: x.id, source_table: 'cinema', source_id: x.id, tipo: 'movie', titulo: x.titulo, descricao: x.description, genero: x.category, ano: x.year, poster: x.poster, banner: x.banner, url: x.url })),
            ...(rs.data || []).map((x: any) => ({ id: x.id_n, source_table: 'series', source_id: x.id_n, tipo: 'series', titulo: x.titulo, descricao: x.descricao, genero: x.genero, ano: x.ano, poster: x.poster || x.capa, banner: x.banner, url: null }))
          ] as SearchCatalogItem[];
          finais = filtroAdultoCliente() ? aprox.filter((r) => !contemTermoAdulto(r.genero) && !contemTermoAdulto(r.tipo)) : aprox;
          if (finais.length) setAvisoBusca('Não achei exatamente isso. Veja títulos parecidos:');
        } catch { /* sem busca aproximada: segue vazio */ }
      }
      setResultados(finais);
      setBuscando(false);
      if (filtrados.length > 0) guardarBusca(termoAtual);
    }, 300);

    return () => clearTimeout(t);
  }, [termo, tipo, anoMin, notaMin, genero, temFiltro, anoIncompleto, duracao, comLegenda, noElenco]);


  return (
    <div className="px-5 pt-6 pb-10">
      <div className="mb-6 max-w-[min(34rem,100%)] relative">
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
          className="w-full bg-card border border-border rounded-card pl-4 pr-12 py-2.5 text-[clamp(1rem,1.3vw,1.8rem)] text-white placeholder:text-textmuted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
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

      <div className="flex flex-wrap items-center gap-2 mb-6 max-w-3xl text-[clamp(0.85rem,1.1vw,1.5rem)]">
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
          placeholder="Ano (AAAA ou AA)"
          className="w-[10rem] bg-card border border-border rounded-full px-3 py-1.5 text-white placeholder:text-textmuted"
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
          className="w-[11rem] bg-card border border-border rounded-full px-3 py-1.5 text-white placeholder:text-textmuted"
        />
        <select value={duracao} onChange={(e) => setDuracao(e.target.value as any)} className="bg-card border border-border rounded-full px-3 py-1.5 text-white" aria-label="Duração">
          <option value="">Qualquer duração</option>
          <option value="curto">Curto (até 1h35)</option>
          <option value="medio">Médio (até 2h10)</option>
          <option value="longo">Longo (+2h10)</option>
        </select>
        <button type="button" onClick={() => setComLegenda((v) => !v)} aria-pressed={comLegenda} className={`focusable rounded-full px-4 py-1.5 border ${comLegenda ? 'bg-gold text-black border-gold' : 'bg-white/10 text-white border-border'}`}>Com legenda</button>
        <button type="button" onClick={() => setNoElenco((v) => !v)} aria-pressed={noElenco} className={`focusable rounded-full px-4 py-1.5 border ${noElenco ? 'bg-gold text-black border-gold' : 'bg-white/10 text-white border-border'}`}>Buscar por ator</button>
        {temFiltro && (
          <button
            type="button"
            onClick={() => {
              setTipo('todos');
              setAnoMin('');
              setNotaMin('');
              setGenero('');
              setDuracao('');
              setComLegenda(false);
            }}
            className="focusable text-gold underline"
          >
            Limpar filtros
          </button>
        )}
      </div>

      {!termo.trim() && !temFiltro && (
        <div className="mb-4">
          <p className="text-[clamp(0.875rem,1.1vw,1.5rem)] text-textmuted mb-2">Explore por gênero</p>
          <div className="flex flex-wrap gap-2">
            {['Ação', 'Comédia', 'Drama', 'Animação', 'Aventura', 'Ficção científica', 'Romance', 'Documentário', 'Infantil', 'Terror']
              .filter((g) => !(filtroAdultoCliente() && contemTermoAdulto(g)))
              .map((g) => (
                <button key={g} type="button" onClick={() => setGenero(g)}
                  className="focusable rounded-full border border-white/25 px-3 py-1.5 text-white/90 text-[clamp(0.875rem,1.1vw,1.5rem)]">
                  {g}
                </button>
              ))}
          </div>
        </div>
      )}

      {anoIncompleto && <p className="text-[clamp(1rem,1.4vw,2rem)] text-textmuted">Digite o ano com 2 (AA) ou 4 dígitos (AAAA).</p>}
      {(termo.trim() || temFiltro) && !anoIncompleto && !buscando && resultados.length === 0 && (
        <p className="text-[clamp(1rem,1.4vw,2rem)] text-textmuted">
          {anosFiltro
            ? `Ainda não há títulos de ${anosFiltro.length === 1 ? anosFiltro[0] : `${anosFiltro[0]} ou ${anosFiltro[1]}`} no catálogo.`
            : <>Nenhum título encontrado para &ldquo;{termo}&rdquo;.</>}{' '}
          <a href="/pedidos" className="focusable text-gold underline">Pedir este título</a>
        </p>
      )}

      {avisoBusca && <p className="text-textmuted mb-3">{avisoBusca}</p>}
      <SearchResultsGrid results={resultados} />
    </div>
  );
}
