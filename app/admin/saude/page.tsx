'use client';

import { useEffect, useState } from 'react';
import { VoltarAdmin } from '@/components/BotaoTresD';
import { supabaseBrowser } from '@/lib/supabase/client';

type Saude = {
  revisao: { problema: string; tipo: string; n: number }[];
  erros_24h: number; erros_7d: number; push_ativos: number; push_inativos: number; vinculos_pendentes: number;
  abertura: { aparelho: string; amostras: number; fcp_p50: number; load_p75: number }[];
};

const NOME: Record<string, string> = {
  'item-dark-removido': 'Removido do Archive', 'sem-moov': 'Arquivo incompleto (sem índice)', 'h264-10bit': 'Vídeo 10-bit (falha em TVs)',
  'link-morto': 'Link fora do ar (verificação automática)', hevc: 'Codec HEVC'
};
const APARELHO: Record<string, string> = { tv: 'TV / projetor', celular: 'Celular', tablet: 'Tablet', pc: 'Computador' };

function Cartao({ titulo, valor, sub, alerta }: { titulo: string; valor: string | number; sub?: string; alerta?: boolean }) {
  return (
    <div className={`rounded-lg p-4 bg-panel border ${alerta ? 'border-red-500/60' : 'border-border'}`}>
      <p className="text-[0.75rem] text-white/60">{titulo}</p>
      <p className={`text-3xl font-bold ${alerta ? 'text-red-400' : 'text-gold'}`}>{valor}</p>
      {sub && <p className="text-[0.75rem] text-white/50 mt-1">{sub}</p>}
    </div>
  );
}

// Painel de saúde do sistema: tudo o que costuma dar problema, numa tela só.
export default function PainelSaudePage() {
  const [d, setD] = useState<Saude | null>(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    supabaseBrowser.rpc('painel_saude').then(({ data, error }) => {
      if (error) setErro(error.message); else setD(data as Saude);
    });
  }, []);
  const seg = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`);
  const totalRev = d?.revisao.reduce((a, r) => a + r.n, 0) ?? 0;
  return (
    <div className="px-6 md:px-10 pt-10 pb-10 max-w-[1000px]">
      <VoltarAdmin />
      <h1 className="text-2xl font-medium my-3">Painel de saúde</h1>
      {erro && <p className="text-red-400 text-sm">{erro}</p>}
      {!d && !erro && <p className="text-textmuted">Carregando…</p>}
      {d && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <Cartao titulo="Títulos em revisão" valor={totalRev} sub="escondidos ou com aviso" alerta={totalRev > 0} />
            <Cartao titulo="Erros do player (24 h)" valor={d.erros_24h} sub={`${d.erros_7d} em 7 dias`} alerta={d.erros_24h > 20} />
            <Cartao titulo="Aparelhos com avisos" valor={d.push_ativos} sub={`${d.push_inativos} expirados`} alerta={d.push_ativos === 0} />
            <Cartao titulo="Códigos de TV pendentes" valor={d.vinculos_pendentes} sub="login por QR code" />
          </div>
          <h2 className="font-bold mb-2">Vídeos com problema</h2>
          {d.revisao.length === 0 ? <p className="text-white/70 mb-6">Nenhum. 🎉</p> : (
            <ul className="mb-2 text-sm">
              {d.revisao.map((r) => (
                <li key={r.problema + r.tipo} className="flex justify-between border-b border-border py-1.5">
                  <span>{NOME[r.problema] || r.problema} · {r.tipo === 'filme' ? 'filmes' : 'episódios'}</span><b>{r.n}</b>
                </li>
              ))}
            </ul>
          )}
          <p className="text-[0.75rem] text-white/50 mb-6">Removidos, sem índice e links mortos já não são sugeridos na Home. Troque o link em “Links fora do ar”.</p>
          <h2 className="font-bold mb-2">Velocidade de abertura (7 dias)</h2>
          {d.abertura.length === 0 ? <p className="text-white/70">Ainda sem amostras: elas aparecem conforme o sistema é aberto nos aparelhos.</p> : (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-white/60"><th className="py-1">Aparelho</th><th>Amostras</th><th>Primeira imagem (mediana)</th><th>Carga total (75%)</th></tr></thead>
              <tbody>
                {d.abertura.map((a) => (
                  <tr key={a.aparelho} className="border-t border-border">
                    <td className="py-1.5">{APARELHO[a.aparelho] || a.aparelho}</td><td>{a.amostras}</td>
                    <td className={a.fcp_p50 > 3000 ? 'text-red-400' : ''}>{seg(a.fcp_p50)}</td>
                    <td className={a.load_p75 > 8000 ? 'text-red-400' : ''}>{seg(a.load_p75)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  );
}
