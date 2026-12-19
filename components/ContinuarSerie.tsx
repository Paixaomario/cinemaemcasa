'use client';

import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { perfilIdAtual } from '@/lib/perfilAtivo';
import { LinkAssistir } from './LinkAssistir';

interface Props {
  serieId: number;
  temporadas: { id_n: number; numero_temporada: number | null }[];
}

// "Continuar T2 E5": último episódio desta série que o perfil começou (e não terminou).
export function ContinuarSerie({ serieId, temporadas }: Props) {
  const [alvo, setAlvo] = useState<{ ep: number; rotulo: string } | null>(null);

  useEffect(() => {
    let ativo = true;
    (async () => {
      const { data: u } = await supabaseBrowser.auth.getUser();
      if (!u.user) return;
      const { data: prog } = await supabaseBrowser
        .from('user_progress')
        .select('content_id,watched_time,duration')
        .eq('user_id', u.user.id)
        .eq('perfil_id', perfilIdAtual())
        .lt('content_id', '0')
        .order('last_watched', { ascending: false })
        .limit(30);
      const ids = (prog || []).map((p: any) => Math.abs(Number(p.content_id))).filter(Boolean);
      if (!ids.length || !ativo) return;
      const { data: eps } = await supabaseBrowser
        .from('episodios')
        .select('id_n,numero_episodio,temporada_id')
        .in('id_n', ids);
      const doSerie = new Map((eps || []).filter((e: any) => temporadas.some((t) => t.id_n === e.temporada_id)).map((e: any) => [e.id_n, e]));
      for (const p of prog || []) {
        const e: any = doSerie.get(Math.abs(Number(p.content_id)));
        if (!e) continue;
        if (Number(p.duration) > 0 && Number(p.watched_time) / Number(p.duration) > 0.95) continue;
        const t = temporadas.find((x) => x.id_n === e.temporada_id);
        if (ativo) setAlvo({ ep: e.id_n, rotulo: `Continuar T${t?.numero_temporada ?? '?'} E${e.numero_episodio}` });
        return;
      }
    })();
    return () => {
      ativo = false;
    };
  }, [serieId, temporadas]);

  if (!alvo) return null;
  return (
    <LinkAssistir
      href={`/series/${serieId}/assistir/${alvo.ep}`}
      className="focusable bg-accent text-white text-[0.9375rem] md:text-[1.0625rem] font-medium rounded-card px-6 py-3 inline-flex items-center"
    >
      <i className="ti ti-player-play-filled mr-2" aria-hidden="true" />
      {alvo.rotulo}
    </LinkAssistir>
  );
}
