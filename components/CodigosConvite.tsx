'use client';

import { useCallback, useEffect, useState } from 'react';

type Codigo = { id: string; codigo: string; nota: string | null; usos_max: number; usos: number; expira_em: string | null; revogado: boolean; criado_em: string };

const formatar = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;
const situacao = (c: Codigo) => {
  if (c.revogado) return { t: 'Cancelado', cor: 'text-white/40' };
  if (c.expira_em && new Date(c.expira_em).getTime() < Date.now()) return { t: 'Vencido', cor: 'text-white/40' };
  if (c.usos >= c.usos_max) return { t: 'Usado', cor: 'text-white/40' };
  return { t: 'Ativo', cor: 'text-emerald-400' };
};

// Painel do administrador: gera e cancela códigos de convite. Sem código válido ninguém cria conta.
export function CodigosConvite() {
  const [lista, setLista] = useState<Codigo[] | null>(null);
  const [erro, setErro] = useState('');
  const [nota, setNota] = useState('');
  const [usos, setUsos] = useState(1);
  const [dias, setDias] = useState(7);
  const [novo, setNovo] = useState<Codigo | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    const r = await fetch('/api/admin/codigos', { cache: 'no-store' });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setErro(d.erro || 'Erro ao carregar.'); return; }
    setLista(d.codigos || []);
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  const gerar = async () => {
    setOcupado(true); setErro(''); setCopiado(false);
    const r = await fetch('/api/admin/codigos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nota, usos_max: usos, dias }) });
    const d = await r.json().catch(() => ({}));
    setOcupado(false);
    if (!r.ok) { setErro(d.erro || 'Não foi possível gerar.'); return; }
    setNovo(d.codigo); setNota(''); carregar();
  };
  const cancelar = async (id: string) => {
    if (!window.confirm('Cancelar este código? Ele deixa de valer agora (contas já criadas continuam).')) return;
    await fetch('/api/admin/codigos', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
    carregar();
  };
  const link = (c: string) => `${window.location.origin}/login?codigo=${c}`;
  const whatsapp = (c: string) => `https://wa.me/?text=${encodeURIComponent(`Você foi convidado para o Cinema em Casa 🎬\nCrie sua conta por aqui (o código já vai preenchido):\n${link(c)}\nCódigo: ${formatar(c)}`)}`;
  const copiar = async (texto: string) => { try { await navigator.clipboard.writeText(texto); setCopiado(true); } catch { setErro('Não consegui copiar. Selecione e copie manualmente.'); } };

  return (
    <section className="mb-8 rounded-xl p-4 bg-panel border border-border" aria-label="Códigos de convite">
      <h2 className="font-bold">Códigos de convite</h2>
      <p className="text-[0.875rem] text-white/60 mb-3">O acesso é só por convite: quem não tem um código válido não consegue criar conta.</p>
      <div className="flex flex-wrap items-end gap-2 mb-3">
        <label className="text-[0.75rem] text-white/60">Para quem (opcional)
          <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={80} placeholder="Ex.: Maria" className="focusable block mt-1 w-44 rounded-lg bg-white/[.06] border border-white/15 px-3 py-2 text-[0.9375rem] text-white" />
        </label>
        <label className="text-[0.75rem] text-white/60">Pessoas
          <input type="number" min={1} max={50} value={usos} onChange={(e) => setUsos(Number(e.target.value))} className="focusable block mt-1 w-20 rounded-lg bg-white/[.06] border border-white/15 px-3 py-2 text-[0.9375rem] text-white" />
        </label>
        <label className="text-[0.75rem] text-white/60">Vale por (dias)
          <input type="number" min={0} max={365} value={dias} onChange={(e) => setDias(Number(e.target.value))} className="focusable block mt-1 w-24 rounded-lg bg-white/[.06] border border-white/15 px-3 py-2 text-[0.9375rem] text-white" />
        </label>
        <button onClick={gerar} disabled={ocupado} className="focusable rounded-lg px-4 py-2 font-semibold text-black bg-gradient-to-b from-[#F6E3A8] to-[#C9A24B] disabled:opacity-60">Gerar código</button>
      </div>
      <p className="text-[0.75rem] text-white/40 mb-3">Dias = 0 significa sem vencimento.</p>
      {erro && <p className="text-red-400 text-sm mb-2">{erro}</p>}
      {novo && (
        <div className="rounded-lg border border-[#E8C97A]/40 bg-[#E8C97A]/10 p-3 mb-3">
          <p className="text-[0.75rem] text-white/60">Código novo (guarde ou envie agora):</p>
          <p className="text-2xl font-bold tracking-[0.2em] text-gold my-1">{formatar(novo.codigo)}</p>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => copiar(formatar(novo.codigo))} className="focusable rounded-lg px-3 py-1.5 text-[0.875rem] bg-white/10">Copiar código</button>
            <button onClick={() => copiar(link(novo.codigo))} className="focusable rounded-lg px-3 py-1.5 text-[0.875rem] bg-white/10">Copiar link de cadastro</button>
            <a href={whatsapp(novo.codigo)} target="_blank" rel="noopener noreferrer" className="focusable rounded-lg px-3 py-1.5 text-[0.875rem] bg-emerald-600/80 text-white">Enviar pelo WhatsApp</a>
            {copiado && <span className="text-emerald-400 text-[0.875rem] self-center">Copiado!</span>}
          </div>
        </div>
      )}
      {!lista && !erro && <p className="text-textmuted text-sm">Carregando…</p>}
      {lista && lista.length === 0 && <p className="text-white/60 text-sm">Nenhum código gerado ainda.</p>}
      {lista && lista.length > 0 && (
        <ul className="text-sm">
          {lista.map((c) => {
            const st = situacao(c);
            return (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2">
                <span><b className="tracking-[0.12em]">{formatar(c.codigo)}</b>{c.nota ? <span className="text-white/60"> · {c.nota}</span> : null}</span>
                <span className="flex items-center gap-3">
                  <span className="text-white/50">{c.usos}/{c.usos_max} {c.usos_max === 1 ? 'uso' : 'usos'}{c.expira_em ? ` · até ${new Date(c.expira_em).toLocaleDateString('pt-BR')}` : ''}</span>
                  <span className={st.cor}>{st.t}</span>
                  {st.t === 'Ativo' && <a href={whatsapp(c.codigo)} target="_blank" rel="noopener noreferrer" className="focusable text-emerald-300 underline">WhatsApp</a>}
                  {st.t === 'Ativo' && <button onClick={() => cancelar(c.id)} className="focusable text-red-300 underline">Cancelar</button>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
