'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';
import { perfilIdAtual, lerPerfilAtivo } from '@/lib/perfilAtivo';
import { Logo } from '@/components/Logo';
import { tamanhoTMDB } from '@/lib/exibicao';

type R = { horas: number; titulos: number; dias: number; maratona: number; generos: [string, number][]; top: string; capa: string };

// Resumo do ano do perfil ativo, calculado no navegador a partir do histórico (user_progress).
export default function ResumoPage() {
  const ano = new Date().getFullYear();
  const [r, setR] = useState<R | null>(null);
  const [msg, setMsg] = useState('Carregando…');
  const botao = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (r) botao.current?.focus({ preventScroll: true }); }, [r]);
  useEffect(() => {
    (async () => {
      try {
        const { data: u } = await supabaseBrowser.auth.getUser();
        if (!u.user) { setMsg('Entre na sua conta para ver o resumo.'); return; }
        const { data: prog } = await supabaseBrowser.from('user_progress').select('content_id,watched_time,last_watched')
          .eq('user_id', u.user.id).eq('perfil_id', perfilIdAtual()).gte('last_watched', `${ano}-01-01`).limit(2000);
        const l = prog || [];
        if (!l.length) { setMsg('Ainda não há histórico neste ano. Assista algo e volte!'); return; }
        const seg = l.reduce((a, p) => a + (Number(p.watched_time) || 0), 0);
        const porDia = new Map<string, number>();
        l.forEach((p) => { const d = String(p.last_watched).slice(0, 10); porDia.set(d, (porDia.get(d) || 0) + 1); });
        const ids = l.map((p) => Number(p.content_id)).filter((n) => n > 0);
        const conta = new Map<string, number>();
        let top = '', capa = '';
        if (ids.length) {
          const { data: fs } = await supabaseBrowser.from('cinema').select('id,titulo,category,poster').in('id', ids.slice(0, 300));
          (fs || []).forEach((f: any) => String(f.category || '').split(/[,/]/).map((g) => g.trim()).filter((g) => g && !/lançamento|adulto|negritude/i.test(g)).forEach((g) => conta.set(g, (conta.get(g) || 0) + 1)));
          const tempo = new Map<number, number>();
          l.forEach((p) => { const n = Number(p.content_id); if (n > 0) tempo.set(n, Math.max(tempo.get(n) || 0, Number(p.watched_time) || 0)); });
          const melhor = Array.from(tempo.entries()).sort((a, b) => b[1] - a[1])[0];
          capa = String((fs || []).find((f: any) => f.id === melhor?.[0])?.poster || '');
          top = String((fs || []).find((f: any) => f.id === melhor?.[0])?.titulo || '').replace(/\s*\(?\b(19|20)\d{2}\)?\s*$/, '');
        }
        setR({ horas: Math.round(seg / 3600), titulos: l.length, dias: porDia.size, maratona: Math.max(...Array.from(porDia.values())), generos: Array.from(conta.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3), top, capa });
      } catch { setMsg('Não foi possível montar o resumo agora.'); }
    })();
  }, [ano]);
  const nome = (typeof window !== 'undefined' && lerPerfilAtivo()?.nome) || '';
  const compartilhar = async () => {
    if (!r) return;
    const texto = `Meu ${ano} no Cinema em Casa: ${r.horas} h assistidas, ${r.titulos} títulos${r.generos[0] ? `, gênero favorito ${r.generos[0][0]}` : ''}. Seu cinema nas mãos ou em casa!`;
    try { if (navigator.share) await navigator.share({ title: 'Meu ano no Cinema em Casa', text: texto, url: window.location.origin }); else await navigator.clipboard.writeText(texto + ' ' + window.location.origin); } catch { /* ok */ }
  };
  return (
    <div className="px-5 md:px-10 pt-10 pb-16 max-w-[34rem] mx-auto">
      {!r ? <p className="text-white/70 text-center">{msg}</p> : (
        <div className="rounded-3xl p-7 border border-white/10 bg-gradient-to-br from-[#1D4E7A] via-[#0a1a2a] to-[#3a2a0a]">
          <div className="flex items-center justify-between mb-4">
            <Logo width={120} />
            {r.capa && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={tamanhoTMDB(r.capa, 'w342') ?? r.capa} alt={r.top} className="w-[92px] aspect-[2/3] object-cover rounded-lg shadow-[0_10px_30px_rgba(0,0,0,.6)] ring-1 ring-white/20" />
            )}
          </div>
          <p className="text-[0.75rem] tracking-[0.14em] text-white/70">{nome ? `${nome.toUpperCase()} · ` : ''}SEU {ano} NO CINEMA EM CASA</p>
          <p className="font-heading font-extrabold text-[4.5rem] leading-none text-gold mt-3">{r.horas} h</p>
          <p className="text-white/80 mb-5">assistidas{r.horas >= 24 ? ` — dá ${(r.horas / 24).toFixed(1).replace('.', ',')} dias seguidos` : ''}</p>
          <ul className="grid gap-2 text-[0.95rem]">
            <li className="flex justify-between border-t border-white/15 pt-2"><span>Títulos assistidos</span><b>{r.titulos}</b></li>
            <li className="flex justify-between border-t border-white/15 pt-2"><span>Dias com cinema</span><b>{r.dias}</b></li>
            <li className="flex justify-between border-t border-white/15 pt-2"><span>Maior dia</span><b>{r.maratona} títulos</b></li>
            {r.generos[0] && <li className="flex justify-between border-t border-white/15 pt-2"><span>Gênero favorito</span><b>{r.generos[0][0]}</b></li>}
            {r.top && <li className="flex justify-between border-t border-white/15 pt-2"><span>Mais assistido</span><b className="text-right">{r.top}</b></li>}
          </ul>
          <button ref={botao} type="button" onClick={compartilhar} className="focusable mt-6 w-full rounded-full bg-gold text-black font-bold py-2.5">Compartilhar meu resumo</button>
        </div>
      )}
      <div className="text-center mt-6"><Link href="/" className="focusable text-white/60 hover:text-gold text-sm">Voltar ao início</Link></div>
    </div>
  );
}
