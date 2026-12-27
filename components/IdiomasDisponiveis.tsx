// Painel elegante "Áudio e legendas" da página do título. Só mostra o que existe no banco; legendas só se tiverem arquivo (funcionam).
export function IdiomasDisponiveis({ audios, legendas, alternativos }: { audios: string[]; legendas: string[]; alternativos: number }) {
  if (!audios.length && !legendas.length) return null;
  return (
    <div className="inline-flex flex-wrap items-stretch gap-x-6 gap-y-2 rounded-xl border border-[#E8C97A]/35 bg-gradient-to-r from-[#E8C97A]/10 to-transparent px-4 py-2.5 self-start">
      {audios.length > 0 && (
        <div className="flex items-center gap-2.5">
          <span className="grid place-items-center w-8 h-8 rounded-full bg-[#E8C97A]/15 text-[#E8C97A]"><i className="ti ti-volume" aria-hidden="true" /></span>
          <div className="leading-tight">
            <p className="text-[0.6875rem] tracking-[0.12em] text-white/55">ÁUDIO</p>
            <p className="text-[clamp(0.85rem,1.1vw,1.25rem)] font-semibold text-white">{audios.join(' · ')}</p>
          </div>
        </div>
      )}
      {legendas.length > 0 && (
        <div className="flex items-center gap-2.5">
          <span className="grid place-items-center w-8 h-8 rounded-full bg-[#E8C97A]/15 text-[#E8C97A]"><i className="ti ti-badge-cc" aria-hidden="true" /></span>
          <div className="leading-tight">
            <p className="text-[0.6875rem] tracking-[0.12em] text-white/55">LEGENDAS</p>
            <p className="text-[clamp(0.85rem,1.1vw,1.25rem)] font-semibold text-white">{legendas.join(' · ')}</p>
          </div>
        </div>
      )}
      {(legendas.length > 0 || alternativos > 0) && (
        <p className="basis-full text-[0.75rem] text-white/50">Durante o filme, toque no botão de áudio e legendas do player para escolher.</p>
      )}
    </div>
  );
}
