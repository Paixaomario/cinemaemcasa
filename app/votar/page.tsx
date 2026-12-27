'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';
import { contemTermoAdulto } from '@/lib/kidsMode';
import { limparTituloExibicao, tamanhoTMDB } from '@/lib/exibicao';

type Perfil = { id: string; nome: string; infantil: boolean; maturidade: string | null };
type Opcao = { id: number; titulo: string; poster: string | null; ano: number | null };

const COLS = 'id,titulo,poster,banner,year,rating,category,genre';

function sortear<T>(lista: T[], n: number): T[] {
  const c = [...lista];
  for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
  return c.slice(0, n);
}

// "O que assistir hoje?": cada perfil escolhe, em sequência no mesmo aparelho, entre 3 filmes sugeridos.
export default function VotarPage() {
  const [perfis, setPerfis] = useState<Perfil[]>([]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [opcoes, setOpcoes] = useState<Opcao[] | null>(null);
  const [votos, setVotos] = useState<number[]>([]);
  const [vencedor, setVencedor] = useState<{ op: Opcao; desempate: boolean } | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    (async () => {
      const { data: u } = await supabaseBrowser.auth.getUser();
      if (!u.user) { setCarregando(false); return; }
      const { data } = await supabaseBrowser.from('perfis_assistindo').select('id,nome,infantil,maturidade').eq('user_id', u.user.id).order('criado_em');
      setPerfis((data || []) as Perfil[]);
      setCarregando(false);
    })();
  }, []);

  const escolhidos = perfis.filter((p) => sel.has(p.id));
  const alternar = (id: string) => setSel((a) => { const n = new Set(a); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const sugerir = async () => {
    setCarregando(true); setMsg(''); setVotos([]); setVencedor(null);
    try {
      const { data: u } = await supabaseBrowser.auth.getUser();
      const restrito = escolhidos.some((p) => p.infantil || p.maturidade === 'adolescente');
      const { data: lista } = await supabaseBrowser.from('lista_perfil').select('content_id').eq('user_id', u.user!.id).eq('content_type', 'movie').in('perfil_id', escolhidos.map((p) => p.id));
      const ids = Array.from(new Set((lista || []).map((l: any) => Number(l.content_id)).filter(Boolean)));
      const ok = (f: any) => f.poster && !(restrito && (contemTermoAdulto(f.category) || contemTermoAdulto(f.genre)));
      let pool: any[] = [];
      if (ids.length) {
        const { data } = await supabaseBrowser.from('cinema').select(COLS).eq('type', 'movie').in('id', ids);
        pool = (data || []).filter(ok);
      }
      let escolha = sortear(pool, 3);
      if (escolha.length < 3) {
        const { data } = await supabaseBrowser.from('cinema').select(COLS).eq('type', 'movie').gte('rating', 7).not('poster', 'is', null).limit(120);
        const jaTem = new Set(escolha.map((f) => f.id));
        const extra = sortear((data || []).filter((f: any) => ok(f) && !jaTem.has(f.id)), 3 - escolha.length);
        escolha = [...escolha, ...extra];
      }
      if (escolha.length < 2) { setMsg('Não encontramos filmes suficientes para sugerir.'); setOpcoes(null); return; }
      setOpcoes(escolha.map((f) => ({ id: f.id, titulo: limparTituloExibicao(f.titulo || ''), poster: tamanhoTMDB(f.poster || f.banner, 'w500'), ano: f.year ?? null })));
    } catch { setMsg('Não foi possível sugerir agora. Tente de novo.'); }
    finally { setCarregando(false); }
  };

  const votar = (idx: number) => {
    if (!opcoes) return;
    const novos = [...votos, idx];
    setVotos(novos);
    if (novos.length < escolhidos.length) return;
    const cont = opcoes.map((_, i) => novos.filter((v) => v === i).length);
    const max = Math.max(...cont);
    const empatados = cont.map((c, i) => (c === max ? i : -1)).filter((i) => i >= 0);
    const g = empatados[Math.floor(Math.random() * empatados.length)];
    setVencedor({ op: opcoes[g], desempate: empatados.length > 1 });
  };

  const voltar = () => { setOpcoes(null); setVotos([]); setVencedor(null); };
  const vez = escolhidos[votos.length];

  return (
    <div className="px-4 md:px-8 pt-8 pb-28 max-w-4xl">
      <h1 className="text-[clamp(1.5rem,2.4vw,3rem)] font-heading font-bold mb-1">O que assistir hoje?</h1>
      <p className="text-white/60 mb-5">Escolha quem vai assistir. Sugerimos 3 filmes e cada um vota na sua vez, no mesmo aparelho.</p>

      {!opcoes && (
        <>
          {perfis.length === 0 && !carregando && <p className="text-white/70">Entre na sua conta e crie pelo menos dois perfis para votar.</p>}
          <div className="flex flex-wrap gap-2 mb-4">
            {perfis.map((p) => (
              <button key={p.id} type="button" onClick={() => alternar(p.id)} aria-pressed={sel.has(p.id)}
                className={`focusable rounded-full px-4 py-2 border ${sel.has(p.id) ? 'bg-gold text-black border-gold font-bold' : 'border-white/25 text-white/85'}`}>
                {p.nome}
              </button>
            ))}
          </div>
          {msg && <p className="text-red-300 mb-3">{msg}</p>}
          <button type="button" onClick={sugerir} disabled={escolhidos.length < 2 || carregando}
            className="focusable bg-gold text-black font-bold rounded-card px-6 py-2.5 disabled:opacity-40">
            {carregando ? 'Procurando…' : 'Sugerir 3 filmes'}
          </button>
          {escolhidos.length < 2 && perfis.length > 0 && <p className="text-white/50 text-sm mt-2">Marque pelo menos 2 perfis.</p>}
        </>
      )}

      {opcoes && !vencedor && vez && (
        <>
          <p className="text-gold text-[clamp(1.1rem,1.6vw,2rem)] mb-3" aria-live="polite">Vez de {vez.nome} · voto {votos.length + 1} de {escolhidos.length}</p>
          <div className="grid grid-cols-3 gap-3">
            {opcoes.map((o, i) => (
              <button key={o.id} type="button" onClick={() => votar(i)} className="focusable text-left rounded-card overflow-hidden bg-card border border-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {o.poster ? <img src={o.poster} alt="" className="w-full aspect-[2/3] object-cover" /> : <div className="w-full aspect-[2/3] bg-white/10" />}
                <span className="block p-2 text-[0.9rem] leading-tight">{o.titulo}{o.ano ? ` (${o.ano})` : ''}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {vencedor && (
        <div className="text-center" aria-live="polite">
          <p className="text-gold mb-3 text-[clamp(1.1rem,1.6vw,2rem)]">{vencedor.desempate ? 'Deu empate — sorteamos entre os mais votados:' : 'A casa decidiu:'}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {vencedor.op.poster && <img src={vencedor.op.poster} alt={vencedor.op.titulo} className="mx-auto w-[min(14rem,60vw)] rounded-card shadow-[0_0_28px_rgba(232,201,122,0.35)]" />}
          <h2 className="text-xl font-bold mt-3">{vencedor.op.titulo}</h2>
          <div className="flex justify-center gap-3 mt-4">
            <Link href={`/filmes/${vencedor.op.id}`} className="focusable bg-gold text-black font-bold rounded-card px-6 py-2.5">Ver detalhes</Link>
            <button type="button" onClick={voltar} className="focusable rounded-card px-5 py-2.5 border border-white/25">Votar de novo</button>
          </div>
        </div>
      )}
    </div>
  );
}
