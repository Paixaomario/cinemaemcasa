'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import { supabaseBrowser } from '@/lib/supabase/client';

// "Entrar com o celular": a TV mostra um código e um QR code; o celular
// (já logado) autoriza em /vincular. Evita digitar e-mail e senha no controle.
export function LoginTV() {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [qr, setQr] = useState('');
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (!aberto) return;
    let ativo = true;
    let timer: ReturnType<typeof setInterval>;
    (async () => {
      const { data, error } = await supabaseBrowser.rpc('criar_codigo_tv');
      if (!ativo) return;
      if (error || !data) {
        setErro('Indisponível agora. Rode o SQL de melhorias no Supabase.');
        return;
      }
      const cod = String(data);
      setCodigo(cod);
      setQr(await QRCode.toDataURL(`${(process.env.NEXT_PUBLIC_SITE_URL || location.origin).replace(/\/$/, '')}/vincular?c=${cod}`, { margin: 1, width: 220 }));
      const fim = Date.now() + 10 * 60_000;
      timer = setInterval(async () => {
        if (Date.now() > fim) {
          clearInterval(timer);
          setErro('Código expirado. Feche e tente de novo.');
          return;
        }
        const { data: hash } = await supabaseBrowser.rpc('resgatar_vinculo', { p_codigo: cod });
        if (!hash) return;
        clearInterval(timer);
        const { error: e2 } = await supabaseBrowser.auth.verifyOtp({ token_hash: String(hash), type: 'magiclink' });
        if (e2) {
          setErro('Não foi possível entrar. Tente de novo.');
          return;
        }
        try {
          localStorage.setItem('manter_logado', '1');
          sessionStorage.setItem('sessao_ativa', '1');
        } catch {
          // ignora
        }
        router.push('/perfil');
      }, 3000);
    })();
    return () => {
      ativo = false;
      clearInterval(timer);
    };
  }, [aberto, router]);

  if (!aberto) {
    return (
      <button type="button" onClick={() => setAberto(true)} className="focusable w-full inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[.06] hover:bg-white/10 py-3 text-[0.9375rem] text-white/90 transition">
        <i className="ti ti-qrcode text-[1.25rem] text-[#E8C97A]" aria-hidden="true" />
        Entrar com o celular (QR code)
      </button>
    );
  }
  return (
    <div className="fixed inset-0 z-[400] bg-black/95 flex flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-lg font-bold">Entrar com o celular</p>
      {erro ? (
        <p className="text-red-400 text-sm">{erro}</p>
      ) : codigo ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {qr && <img src={qr} alt="QR code" className="w-[220px] h-[220px] bg-white rounded" />}
          <p className="text-sm text-white/80 max-w-[340px]">
            Aponte a câmera do celular para o QR code, entre na sua conta e toque em autorizar. Ou abra{' '}
            <b>/vincular</b> no celular e digite:
          </p>
          <p className="text-3xl tracking-[0.3em] font-bold text-gold">{codigo}</p>
          <p className="text-[0.75rem] text-white/50">Aguardando autorização...</p>
        </>
      ) : (
        <p className="text-sm text-white/70">Gerando código...</p>
      )}
      <button onClick={() => { setAberto(false); setErro(''); setCodigo(''); }} className="focusable mt-2 bg-white/10 border border-border rounded-card px-6 py-2.5 text-sm">
        Cancelar
      </button>
    </div>
  );
}
