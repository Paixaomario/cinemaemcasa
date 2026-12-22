/**
 * AUDITORIA DE VÍDEO (SÓ LEITURA) — descobre POR QUE o vídeo fica preto.
 * Para cada filme (cinema) e episódio (episodios) do seu Supabase:
 *   1) testa o link (status, redirecionamento, Accept-Ranges, tamanho);
 *   2) baixa só alguns KB do começo/fim do MP4 (Range) e lê a "caixa" moov:
 *        vídeo: avc1/avc3 = H.264 (ok) · hvc1/hev1 = HEVC · av01 = AV1 · vp09 = VP9
 *        perfil H.264: 100 = High (ok) · 110/122/244 = 10-bit/4:2:2 (a maioria das TVs/celulares NÃO toca)
 *        áudio: mp4a = AAC (ok) · ac-3/ec-3 = Dolby · dtsc/dtsh = DTS (sem som em navegador)
 *        faststart: moov no início (ok) ou no fim (demora muito para começar)
 *   3) grava CSV + JSON e (opcional) a tabela video_revisao.
 * NÃO altera nenhum dado do catálogo. Pode parar (Ctrl+C) e rodar de novo: continua de onde parou.
 *
 *   NEXT_PUBLIC_SUPABASE_URL="https://ebbuobnltsrvqxayrulk.supabase.co" \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY="(chave anon)" \
 *   node scripts/auditar-codec.mjs [--so=filmes|episodios] [--novos=30] [--limite=200] [--pausa=400] [--refazer]
 *
 *   --novos=N   só os N títulos mais recentes (comece por aqui!)
 *   --url=LINK  testa só um link (sem usar o banco)
 *   --gravar    envia os problemas para a tabela video_revisao (exige SUPABASE_SERVICE_ROLE_KEY no seu terminal; nunca no código)
 * Saída: auditoria-video.csv, auditoria-video.json (estado/retomada)
 */
import { readFile, writeFile } from 'node:fs/promises';

const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CHAVE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!process.argv.some((a) => a.startsWith('--url=')) && (!URL_SB || !CHAVE)) { console.error('Faltam NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY.'); process.exit(1); }
const arg = (n, p) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.split('=')[1] : p; };
const SO = arg('so', 'todos');
const NOVOS = Number(arg('novos', 0));
const LIMITE = Number(arg('limite', 100000));
const PAUSA = Number(arg('pausa', 400));
const REFAZER = process.argv.includes('--refazer');
const GRAVAR = process.argv.includes('--gravar');
const ESTADO = 'auditoria-video.json';

const URL_UNICA = arg('url', '');
const hdr = { apikey: CHAVE, Authorization: `Bearer ${CHAVE}` };
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));

async function ler(tabela, cols, ordem) {
  const out = [];
  for (let off = 0; ; off += 1000) {
    const r = await fetch(`${URL_SB}/rest/v1/${tabela}?select=${cols}&order=${ordem}.desc&offset=${off}&limit=1000`, { headers: hdr });
    if (!r.ok) throw new Error(`${tabela}: ${r.status} ${await r.text()}`);
    const l = await r.json(); out.push(...l);
    if (l.length < 1000 || (NOVOS && out.length >= NOVOS)) break;
  }
  return NOVOS ? out.slice(0, NOVOS) : out;
}

async function faixa(url, de, ate) {
  const r = await fetch(url, { headers: { Range: `bytes=${de}-${ate}` }, redirect: 'follow', signal: AbortSignal.timeout(30000) });
  const buf = Buffer.from(await r.arrayBuffer());
  const total = Number((r.headers.get('content-range') || '').split('/')[1]) || Number(r.headers.get('content-length')) || 0;
  return { r, buf, total };
}

/** Lê as caixas do MP4 num buffer e devolve o que encontrou. */
function analisar(buf, achados, base = 0) {
  const tipos4 = ['avc1', 'avc3', 'hvc1', 'hev1', 'av01', 'vp09', 'mp4a', 'ac-3', 'ec-3', 'dtsc', 'dtsh', 'dtse', 'Opus', 'fLaC'];
  const s = buf.toString('latin1');
  for (const t of tipos4) {
    let i = s.indexOf(t);
    while (i >= 0) {
      if (['avc1', 'avc3', 'hvc1', 'hev1', 'av01', 'vp09'].includes(t)) achados.video.add(t); else achados.audio.add(t);
      if (t === 'avc1' || t === 'avc3') {
        const j = s.indexOf('avcC', i);
        if (j > 0 && j - i < 200) achados.perfilAvc = buf[j + 5];
      }
      if (t === 'hvc1' || t === 'hev1') {
        const j = s.indexOf('hvcC', i);
        if (j > 0 && j - i < 200) achados.bitHevc = (buf[j + 4 + 17] & 7) + 8; // bitDepthLuma-8 nos 3 bits baixos
      }
      i = s.indexOf(t, i + 4);
      if (achados.video.size + achados.audio.size > 6) break;
    }
  }
  return achados;
}

function posicaoMoov(buf) {
  // Percorre as caixas de topo: ftyp, (moov|mdat)...
  let pos = 0; const ordem = [];
  while (pos + 8 <= buf.length) {
    let tam = buf.readUInt32BE(pos); const tipo = buf.toString('latin1', pos + 4, pos + 8);
    if (!/^[\x20-\x7e]{4}$/.test(tipo)) break;
    ordem.push(tipo);
    if (tam === 1) { if (pos + 16 > buf.length) break; tam = Number(buf.readBigUInt64BE(pos + 8)); }
    if (tam < 8) break;
    pos += tam;
  }
  return ordem;
}

async function auditarUrl(url) {
  const res = { status: 0, problemas: [], detalhe: {} };
  let u = url.trim();
  if (/,https?:\/\//i.test(u)) { res.problemas.push('url-varias-partes'); u = u.split(/,(?=https?:\/\/)/)[0]; } // filme em partes: testa a 1ª
  if (/^http:\/\/(?!localhost)/i.test(u)) { res.problemas.push('url-http'); u = u.replace(/^http:/i, 'https:'); }
  if (!/\.mp4(\?|$)/i.test(u)) res.problemas.push('nao-mp4');
  if (/\s/.test(u) || /[^\x20-\x7e]/.test(u)) res.problemas.push('url-caracteres-estranhos');
  let ini;
  try { ini = await faixa(u, 0, 1_500_000); } catch (e) { res.problemas.push('inacessivel'); res.detalhe.erro = String(e.message || e); return res; }
  res.status = ini.r.status; res.detalhe.finalUrl = ini.r.url;
  res.detalhe.contentType = ini.r.headers.get('content-type');
  res.detalhe.acceptRanges = ini.r.headers.get('accept-ranges');
  res.detalhe.cors = ini.r.headers.get('access-control-allow-origin');
  res.detalhe.bytes = ini.total;
  if (ini.r.status >= 400) {
    res.problemas.push(ini.r.status === 404 ? '404' : `http-${ini.r.status}`);
    // pergunta ao Archive o que há com o item (restrito? removido? arquivo com outro nome?)
    const m = u.match(/archive\.org\/download\/([^/]+)\/(.+?)(?:\?.*)?$/);
    if (m) {
      try {
        const j = await (await fetch(`https://archive.org/metadata/${m[1]}`, { signal: AbortSignal.timeout(20000) })).json();
        if (!j || !j.metadata) { res.problemas.push('item-nao-existe-ou-removido'); }
        else {
          if (j.is_dark) res.problemas.push('item-dark-removido');
          if (j.metadata.access_restricted_item === 'true' || j.metadata['access-restricted-item'] === 'true') res.problemas.push('item-restrito-so-logado');
          const nome = decodeURIComponent(m[2]);
          const arqs = (j.files || []).map((f) => f.name);
          res.detalhe.arquivoExiste = arqs.includes(nome);
          if (!res.detalhe.arquivoExiste) { res.problemas.push('arquivo-nao-esta-no-item'); res.detalhe.mp4NoItem = arqs.filter((n) => /\.mp4$/i.test(n)).slice(0, 5).join(' | '); }
        }
      } catch { /* sem metadata */ }
    }
    return res;
  }
  if (ini.r.status === 200) res.problemas.push('sem-range'); // servidor ignorou Range: seek/retomar ruim
  if (/text\/html/.test(res.detalhe.contentType || '')) { res.problemas.push('devolve-html'); return res; }
  const achados = { video: new Set(), audio: new Set() };
  const ordem = posicaoMoov(ini.buf);
  let temMoov = ordem.includes('moov');
  // Lê a caixa moov INTEIRA (ela pode passar de 1,5 MB em filmes longos; ler só o começo causava falso "sem áudio").
  const moovCompleto = async (buf, base) => {
    const i = buf.indexOf('moov', 4, 'latin1');
    if (i < 4) return false;
    const tam = buf.readUInt32BE(i - 4);
    const ini0 = base + i - 4;
    if (i - 4 + tam <= buf.length) { analisar(buf.subarray(i - 4, i - 4 + tam), achados); return true; }
    if (tam > 60_000_000) return true;
    const m = await faixa(u, ini0, ini0 + tam - 1);
    analisar(m.buf, achados); return true;
  };
  if (temMoov) { try { await moovCompleto(ini.buf, 0); } catch { analisar(ini.buf, achados); } }
  else analisar(ini.buf, achados);
  if (!temMoov && ini.total > 0) {
    res.problemas.push('moov-no-fim');
    try {
      const base = Math.max(0, ini.total - 4_000_000);
      const fim = await faixa(u, base, ini.total - 1);
      temMoov = fim.buf.includes('moov'); if (temMoov) await moovCompleto(fim.buf, base);
    } catch { /* ignora */ }
  }
  if (!temMoov) res.problemas.push('sem-moov');
  const v = [...achados.video], a = [...achados.audio];
  res.detalhe.video = v.join('+'); res.detalhe.audio = a.join('+');
  if (v.some((x) => ['hvc1', 'hev1'].includes(x))) res.problemas.push('hevc');
  if (v.includes('av01')) res.problemas.push('av1');
  if (v.includes('vp09')) res.problemas.push('vp9-em-mp4');
  if (achados.perfilAvc) { res.detalhe.perfilAvc = achados.perfilAvc; if ([110, 122, 244].includes(achados.perfilAvc)) res.problemas.push('h264-10bit'); }
  if (achados.bitHevc && achados.bitHevc > 8) res.problemas.push('10bit');
  if (a.some((x) => ['ac-3', 'ec-3', 'dtsc', 'dtsh', 'dtse'].includes(x)) && !a.includes('mp4a')) res.problemas.push('audio-sem-aac');
  else if (a.some((x) => ['ac-3', 'ec-3', 'dtsc', 'dtsh', 'dtse'].includes(x))) res.problemas.push('audio-extra-ac3-dts');
  if (!v.length && temMoov) res.problemas.push('sem-trilha-video');
  if (!a.length && temMoov) res.problemas.push('sem-trilha-audio');
  return res;
}

const GRAVES = new Set(['404', 'http-403', 'item-dark-removido', 'item-restrito-so-logado', 'arquivo-nao-esta-no-item', 'item-nao-existe-ou-removido', 'url-varias-partes', 'inacessivel', 'devolve-html', 'sem-moov', 'hevc', 'av1', 'h264-10bit', '10bit', 'audio-sem-aac', 'sem-trilha-video', 'vp9-em-mp4']);

async function main() {
  if (URL_UNICA) { console.log(JSON.stringify(await auditarUrl(URL_UNICA), null, 1)); return; }
  let estado = {};
  if (!REFAZER) { try { estado = JSON.parse(await readFile(ESTADO, 'utf8')); } catch { /* novo */ } }
  const itens = [];
  if (SO !== 'episodios') (await ler('cinema', 'id,titulo,url,created_at', 'id')).forEach((x) => itens.push({ tipo: 'filme', ref: String(x.id), titulo: x.titulo, url: x.url }));
  if (SO !== 'filmes') (await ler('episodios', 'id_n,titulo,arquivo', 'id_n')).forEach((x) => itens.push({ tipo: 'episodio', ref: String(x.id_n), titulo: x.titulo, url: x.arquivo }));
  console.log(`${itens.length} itens. Já feitos: ${Object.keys(estado).length}.`);
  let n = 0;
  for (const it of itens) {
    if (n >= LIMITE) break;
    const chave = `${it.tipo}:${it.ref}`;
    if (estado[chave]) continue;
    n++;
    const r = it.url ? await auditarUrl(it.url) : { status: 0, problemas: ['sem-url'], detalhe: {} };
    estado[chave] = { ...it, ...r, checado_em: new Date().toISOString() };
    const grave = r.problemas.some((p) => GRAVES.has(p));
    console.log(`${grave ? '✗' : r.problemas.length ? '!' : '✓'} ${chave} ${it.titulo} → ${r.problemas.join(',') || 'ok'} ${r.detalhe.video || ''}/${r.detalhe.audio || ''}`);
    if (n % 10 === 0) await writeFile(ESTADO, JSON.stringify(estado));
    await dorme(PAUSA);
  }
  await writeFile(ESTADO, JSON.stringify(estado));
  const linhas = ['tipo;ref;titulo;problemas;video;audio;perfilAvc;bytes;url'];
  const resumo = {};
  for (const e of Object.values(estado)) {
    e.problemas.forEach((p) => { resumo[p] = (resumo[p] || 0) + 1; });
    linhas.push([e.tipo, e.ref, `"${(e.titulo || '').replace(/"/g, '')}"`, e.problemas.join(','), e.detalhe.video || '', e.detalhe.audio || '', e.detalhe.perfilAvc || '', e.detalhe.bytes || '', e.url].join(';'));
  }
  await writeFile('auditoria-video.csv', linhas.join('\n'));
  console.log('\nRESUMO (quantos itens têm cada problema):', resumo);
  if (GRAVAR) {
    const rows = Object.values(estado).filter((e) => e.problemas.some((p) => GRAVES.has(p))).map((e) => ({
      tipo: e.tipo, ref_id: e.ref, url: e.url, problema: e.problemas.filter((p) => GRAVES.has(p)).join(','), detalhe: e.detalhe, checado_em: e.checado_em
    }));
    for (let i = 0; i < rows.length; i += 200) {
      const r = await fetch(`${URL_SB}/rest/v1/video_revisao?on_conflict=tipo,ref_id`, { method: 'POST', headers: { ...hdr, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify(rows.slice(i, i + 200)) });
      if (!r.ok) { console.error('Falha ao gravar video_revisao:', r.status, await r.text()); break; }
    }
    console.log(`${rows.length} itens gravados em video_revisao.`);
  }
  console.log('Arquivos: auditoria-video.csv e auditoria-video.json');
}
main();
