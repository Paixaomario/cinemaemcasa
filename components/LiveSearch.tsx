'use client';

import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { SearchResultsGrid } from './SearchResultsGrid';
import { estaEmModoInfantilCliente, contemTermoAdulto } from '@/lib/kidsMode';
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
    if (!termoAtual) {
      setResultados([]);
      return;
    }

    setBuscando(true);
    const t = setTimeout(async () => {
      const { data } = await supabaseBrowser
        .from('search_catalog')
        .select('*')
        .ilike('titulo', `%${termoAtual}%`)
        .limit(30);
      // Modo infantil (Agente de Perfil): nunca mostra resultado
      // marcado como conteúdo adulto (ver lib/kidsMode.ts).
      const filtrados = estaEmModoInfantilCliente()
        ? (data || []).filter((r) => !contemTermoAdulto(r.genero) && !contemTermoAdulto(r.tipo))
        : data || [];
      setResultados(filtrados);
      setBuscando(false);
    }, 300);

    return () => clearTimeout(t);
  }, [termo]);

  return (
    <div className="px-5 pt-6 pb-10">
      <div className="mb-6 max-w-md relative">
        <input
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          placeholder="Buscar filmes, séries..."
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

      {termo.trim() && !buscando && resultados.length === 0 && (
        <p className="text-sm text-textmuted">Nenhum título encontrado para &ldquo;{termo}&rdquo;.</p>
      )}

      <SearchResultsGrid results={resultados} />
    </div>
  );
}
