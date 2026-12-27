'use client';

import { useState, useRef } from 'react';
import { TitleCard } from './TitleCard';
import { perfilIdAtual } from '@/lib/perfilAtivo';
import { supabaseBrowser } from '@/lib/supabase/client';

interface Item {
  ordem?: number;
  id: number;
  href: string;
  poster: string | null;
  titulo: string;
  ano: number | null;
  rating: number | null;
  trailer: string | null;
  contentType: 'movie' | 'series';
}

interface Props {
  titulo: string;
  itensIniciais: Item[];
}

// Agente de Minha Lista: cada capa tem um botão de excluir (canto
// superior direito) — clique nele remove da lista sem precisar entrar
// na página de detalhes pra fazer isso pelo botão de lá.
export function MinhaListaSecao({ titulo, itensIniciais }: Props) {
  const [itens, setItens] = useState([...itensIniciais].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0)));
  const [ordem, setOrdem] = useState<'recentes' | 'az' | 'ano'>('recentes');
  const [selecionando, setSelecionando] = useState(false);
  const [marcados, setMarcados] = useState<Set<number>>(new Set());
  const [removendo, setRemovendo] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const remover = async (e: React.MouseEvent, item: Item) => {
    e.preventDefault();
    e.stopPropagation();

    const { data: userData } = await supabaseBrowser.auth.getUser();
    if (!userData.user) return;

    const { error } = await supabaseBrowser
      .from('lista_perfil')
      .delete()
      .eq('user_id', userData.user.id)
      .eq('perfil_id', perfilIdAtual())
      .eq('content_id', item.id)
      .eq('content_type', item.contentType);

    if (!error) setItens((prev) => prev.filter((i) => i.id !== item.id));
  };

  const visiveis = [...itens].sort((a, b) =>
    ordem === 'az' ? a.titulo.localeCompare(b.titulo, 'pt-BR') : ordem === 'ano' ? (b.ano ?? 0) - (a.ano ?? 0) : (a.ordem ?? 0) - (b.ordem ?? 0)
  );

  const alternar = (id: number) =>
    setMarcados((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const sairSelecao = () => { setSelecionando(false); setMarcados(new Set()); };

  const removerMarcados = async () => {
    if (!marcados.size || removendo) return;
    setRemovendo(true);
    try {
      const { data: userData } = await supabaseBrowser.auth.getUser();
      if (!userData.user) return;
      const ids = Array.from(marcados);
      const { error } = await supabaseBrowser
        .from('lista_perfil')
        .delete()
        .eq('user_id', userData.user.id)
        .eq('perfil_id', perfilIdAtual())
        .eq('content_type', itens[0]?.contentType || 'movie')
        .in('content_id', ids);
      if (!error) { setItens((prev) => prev.filter((i) => !marcados.has(i.id))); sairSelecao(); }
    } finally { setRemovendo(false); }
  };

  const aoRodarMouse = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    if (!el) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    }
  };

  if (itens.length === 0) return null;

  return (
    <div className="mb-6">
      <h2 className="text-[1.25rem] md:text-[1.5rem] lg:text-[1.75rem] font-heading font-bold text-white mb-3 px-2 relative z-[101] pointer-events-none [text-shadow:0_2px_8px_rgba(0,0,0,0.95)]">
        {titulo}
      </h2>
      <div className="flex flex-wrap items-center gap-2 px-2 mb-2 text-[0.8125rem]">
        {(['recentes', 'az', 'ano'] as const).map((o) => (
          <button key={o} type="button" onClick={() => setOrdem(o)} aria-pressed={ordem === o}
            className={`focusable rounded-full px-3 py-1 border ${ordem === o ? 'bg-white text-black border-white' : 'border-white/25 text-white/80'}`}>
            {o === 'recentes' ? 'Recentes' : o === 'az' ? 'A–Z' : 'Ano'}
          </button>
        ))}
        <button type="button" onClick={() => (selecionando ? sairSelecao() : setSelecionando(true))}
          className="focusable rounded-full px-3 py-1 border border-white/25 text-white/80 ml-auto">
          {selecionando ? 'Cancelar' : 'Selecionar vários'}
        </button>
        {selecionando && (
          <button type="button" onClick={removerMarcados} disabled={!marcados.size || removendo}
            className="focusable rounded-full px-3 py-1 bg-red-600 text-white disabled:opacity-40">
            {removendo ? 'Removendo…' : `Remover (${marcados.size})`}
          </button>
        )}
      </div>
      <div
        ref={scrollRef}
        onWheel={aoRodarMouse}
        className="flex gap-2 md:gap-3 overflow-x-auto overflow-y-visible px-3 py-8 -my-8"
        style={{ scrollSnapType: 'x proximity' }}
      >
        {visiveis.map((item, idx) => (
          <div
            key={item.id}
            data-carousel-card="true"
            className={`relative shrink-0 poster-card-width ${idx === 0 && ordem === 'recentes' && visiveis.length > 3 ? 'lista-destaque' : ''}`}
            style={{ scrollSnapAlign: 'start' }}
          >
            <TitleCard
              href={item.href}
              poster={item.poster}
              titulo={item.titulo}
              ano={item.ano}
              rating={item.rating}
              trailer={item.trailer}
              tall
            />
            {selecionando && (
              <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); alternar(item.id); }}
                aria-pressed={marcados.has(item.id)} aria-label={`Selecionar ${item.titulo}`}
                className={`focusable absolute inset-0 z-[120] rounded-card border-2 ${marcados.has(item.id) ? 'border-gold bg-black/50' : 'border-transparent bg-black/20'}`}>
                {marcados.has(item.id) && <i className="ti ti-check text-3xl text-gold" aria-hidden="true" />}
              </button>
            )}
            <button
              onClick={(e) => remover(e, item)}
              aria-label={`Remover ${item.titulo} da minha lista`}
              className="focusable absolute top-2 right-2 z-[110] w-7 h-7 rounded-full bg-black/70 backdrop-blur flex items-center justify-center text-white"
            >
              <i className="ti ti-trash text-[0.875rem]" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
