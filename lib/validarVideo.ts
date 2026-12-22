/**
 * Validação de um link de vídeo ANTES de gravar no banco (cadastro novo).
 * Lê só o começo (e, se preciso, o fim) do MP4 por Range e identifica codec de vídeo/áudio.
 * Mesma lógica de scripts/auditar-codec.mjs. Nunca altera dados.
 */
export type ResultadoVideo = {
  ok: boolean; // pode cadastrar
  problemas: string[];
  fatal: string[]; // problemas que causam tela preta/erro
  video?: string;
  audio?: string;
  perfilAvc?: number;
};

const FATAIS = new Set(['inacessivel', '404', 'devolve-html', 'sem-moov', 'hevc', 'av1', 'h264-10bit', '10bit', 'audio-sem-aac', 'sem-trilha-video', 'vp9-em-mp4', 'url-invalida', 'nao-mp4']);

export function urlDeVideoValida(url: string): boolean {
  return /^https:\/\/[^\s]+\.mp4(\?[^\s]*)?$/i.test(url.trim());
}

function caixasTopo(buf: Buffer): string[] {
  const ordem: string[] = [];
  let pos = 0;
  while (pos + 8 <= buf.length) {
    let tam = buf.readUInt32BE(pos);
    const tipo = buf.toString('latin1', pos + 4, pos + 8);
    if (!/^[\x20-\x7e]{4}$/.test(tipo)) break;
    ordem.push(tipo);
    if (tam === 1) { if (pos + 16 > buf.length) break; tam = Number(buf.readBigUInt64BE(pos + 8)); }
    if (tam < 8) break;
    pos += tam;
  }
  return ordem;
}

type Achados = { video: Set<string>; audio: Set<string>; perfilAvc?: number; bitHevc?: number };
function ler(buf: Buffer, a: Achados) {
  const s = buf.toString('latin1');
  for (const t of ['avc1', 'avc3', 'hvc1', 'hev1', 'av01', 'vp09']) {
    const i = s.indexOf(t);
    if (i < 0) continue;
    a.video.add(t);
    if (t.startsWith('avc')) { const j = s.indexOf('avcC', i); if (j > 0 && j - i < 200) a.perfilAvc = buf[j + 5]; }
    if (t.startsWith('hvc') || t.startsWith('hev')) { const j = s.indexOf('hvcC', i); if (j > 0 && j - i < 200) a.bitHevc = (buf[j + 21] & 7) + 8; }
  }
  for (const t of ['mp4a', 'ac-3', 'ec-3', 'dtsc', 'dtsh', 'dtse']) if (s.indexOf(t) >= 0) a.audio.add(t);
}

async function faixa(url: string, de: number, ate: number) {
  const r = await fetch(url, { headers: { Range: `bytes=${de}-${ate}` }, redirect: 'follow', signal: AbortSignal.timeout(9000) });
  const buf = Buffer.from(await r.arrayBuffer());
  const total = Number((r.headers.get('content-range') || '').split('/')[1]) || Number(r.headers.get('content-length')) || 0;
  return { r, buf, total };
}

export async function validarVideo(urlBruta: string): Promise<ResultadoVideo> {
  const url = (urlBruta || '').trim();
  const problemas: string[] = [];
  if (!urlDeVideoValida(url)) problemas.push(/^http:\/\//i.test(url) ? 'url-http' : 'url-invalida');
  if (problemas.includes('url-invalida')) return { ok: false, problemas, fatal: ['url-invalida'] };
  let ini;
  try { ini = await faixa(url.replace(/^http:/i, 'https:'), 0, 1_500_000); } catch { return { ok: false, problemas: [...problemas, 'inacessivel'], fatal: ['inacessivel'] }; }
  if (ini.r.status === 404) return { ok: false, problemas: [...problemas, '404'], fatal: ['404'] };
  if (ini.r.status >= 400) return { ok: false, problemas: [...problemas, `http-${ini.r.status}`], fatal: ['inacessivel'] };
  if (/text\/html/.test(ini.r.headers.get('content-type') || '')) return { ok: false, problemas: [...problemas, 'devolve-html'], fatal: ['devolve-html'] };
  const a: Achados = { video: new Set(), audio: new Set() };
  ler(ini.buf, a);
  let temMoov = caixasTopo(ini.buf).includes('moov');
  if (!temMoov && ini.total > 0) {
    problemas.push('moov-no-fim');
    try { const fim = await faixa(url, Math.max(0, ini.total - 4_000_000), ini.total - 1); ler(fim.buf, a); temMoov = fim.buf.includes('moov'); } catch { /* ignora */ }
  }
  if (!temMoov) problemas.push('sem-moov');
  const v = [...a.video], au = [...a.audio];
  if (v.some((x) => x === 'hvc1' || x === 'hev1')) problemas.push('hevc');
  if (v.includes('av01')) problemas.push('av1');
  if (v.includes('vp09')) problemas.push('vp9-em-mp4');
  if (a.perfilAvc && [110, 122, 244].includes(a.perfilAvc)) problemas.push('h264-10bit');
  if (a.bitHevc && a.bitHevc > 8) problemas.push('10bit');
  if (au.some((x) => x !== 'mp4a') && !au.includes('mp4a')) problemas.push('audio-sem-aac');
  if (!v.length && temMoov) problemas.push('sem-trilha-video');
  const fatal = problemas.filter((p) => FATAIS.has(p));
  return { ok: fatal.length === 0, problemas, fatal, video: v.join('+'), audio: au.join('+'), perfilAvc: a.perfilAvc };
}

export const DICA_CONVERSAO = 'Converta com: ffmpeg -i ENTRADA -c:v libx264 -profile:v high -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart SAIDA.mp4';
