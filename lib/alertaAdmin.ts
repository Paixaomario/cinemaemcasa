import * as webpush from 'web-push';
import type { SupabaseClient } from '@supabase/supabase-js';

/** Envia um aviso (push) aos aparelhos dos administradores. Nunca lança erro. */
export async function avisarAdmins(admin: SupabaseClient, titulo: string, corpo: string, url: string, tag: string) {
  try {
    const pub = process.env.NEXT_PUBLIC_AVISOS_PUBLICA, priv = process.env.AVISOS_PRIVADA;
    if (!pub || !priv) return 0;
    webpush.setVapidDetails('mailto:avisos@cinema-em-casa.local', pub, priv);
    const { data: admins } = await admin.from('profiles').select('id').eq('is_admin', true);
    const ids = (admins || []).map((a: { id: string }) => a.id);
    if (!ids.length) return 0;
    const { data: subs } = await admin.from('push_subscriptions').select('subscription_data').in('user_id', ids).or('active.is.null,active.eq.true').limit(20);
    let n = 0;
    for (const s of subs || []) {
      try { await webpush.sendNotification(s.subscription_data as never, JSON.stringify({ titulo, corpo, url, tag })); n++; } catch { /* aparelho inválido */ }
    }
    return n;
  } catch { return 0; }
}

/** Alerta (no máximo 1 por dia) se a abertura do sistema está lenta nos aparelhos: mediana da 1ª imagem acima de 5 s. */
export async function verificarLentidao(admin: SupabaseClient) {
  try {
    const hoje = new Date().toISOString().slice(0, 10);
    const chave = `alerta-lento-${hoje}`;
    const { data: ja } = await admin.from('avisos_enviados').select('chave').eq('chave', chave).maybeSingle();
    if (ja) return;
    const { data } = await admin.from('metricas_abertura').select('aparelho,fcp_ms').gte('criado_em', new Date(Date.now() - 24 * 3600_000).toISOString()).limit(1000);
    const por = new Map<string, number[]>();
    for (const r of data || []) por.set(r.aparelho, [...(por.get(r.aparelho) || []), Number(r.fcp_ms)]);
    const lentos: string[] = [];
    for (const [ap, v] of Array.from(por.entries())) {
      if (v.length < 5) continue;
      const med = v.sort((a, b) => a - b)[Math.floor(v.length / 2)];
      if (med > 5000) lentos.push(`${ap} (${(med / 1000).toFixed(1)} s)`);
    }
    if (!lentos.length) return;
    await avisarAdmins(admin, 'Sistema lento hoje', `Primeira imagem demorou mais de 5 s em: ${lentos.join(', ')}. Veja o Painel de saúde.`, '/admin/saude', chave);
    await admin.from('avisos_enviados').upsert({ chave });
  } catch { /* alerta extra */ }
}
