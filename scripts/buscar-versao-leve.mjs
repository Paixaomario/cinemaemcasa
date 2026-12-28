/**
 * VERSÃO LEVE DOS VÍDEOS — procura, no próprio Archive.org, a cópia menor (derivada, ex.: "512Kb MPEG4") de cada filme/episódio
 * e grava o link na tabela NOVA video_variantes (nada do catálogo é alterado). O site usa essa cópia quando a internet está lenta.
 * A legenda continua sincronizada porque é o mesmo filme, só com menos qualidade.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/buscar-versao-leve.mjs [--gravar] [--so=filmes|episodios] [--novos=30] [--pausa=400]
 *   Nomes aceitos para o arquivo leve (no MESMO item do Archive): <nome>_512kb.mp4, <nome>-720p.mp4, <nome>-480p.mp4, <nome>-360p.mp4 ou <nome>-leve.mp4.
 *   Sem --gravar só mostra o que encontraria (teste seguro).
 */
const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CHAVE = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_SB || !CHAVE) { console.error('Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.'); process.exit(1); }
const arg = (n, p) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.split('=')[1] : p; };
const GRAVAR = process.argv.includes('--gravar');
const SO = arg('so', 'todos');
const NOVOS = Number(arg('novos', 0));
const PAUSA = Number(arg('pausa', 400));
const hdr = { apikey: CHAVE, Authorization: `Bearer ${CHAVE}`, 'Content-Type': 'application/json' };
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));

async function ler(tabela, cols, filtro, ordem) {
  const out = [];
  for (let de = 0; ; de += 1000) {
    const r = await fetch(`${URL_SB}/rest/v1/${tabela}?select=${cols}&${filtro}&order=${ordem}&offset=${de}&limit=1000`, { headers: hdr });
    if (!r.ok) throw new Error(`${tabela}: ${r.status}`);
    const l = await r.json();
    out.push(...l);
    if (l.length < 1000) break;
  }
  return out;
}

// https://archive.org/download/<id>/<arquivo>  (ou /details/<id>/<arquivo>)
function partes(url) {
  const m = /archive\.org\/(?:download|details)\/([^/]+)\/(.+?)(?:\?.*)?$/i.exec(String(url || ''));
  if (!m) return null;
  let nome = m[2];
  try { nome = decodeURIComponent(nome); } catch { /* mantém */ }
  return { id: m[1], nome };
}

const cacheMeta = new Map();
async function metadados(id) {
  if (cacheMeta.has(id)) return cacheMeta.get(id);
  let arquivos = null;
  for (let t = 0; t < 3 && !arquivos; t++) {
    try {
      const r = await fetch(`https://archive.org/metadata/${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(30000) });
      if (r.ok) arquivos = (await r.json()).files || [];
      else if (r.status === 404) arquivos = [];
      else await dorme(2000 * (t + 1));
    } catch { await dorme(2000 * (t + 1)); }
  }
  cacheMeta.set(id, arquivos || []);
  return arquivos || [];
}

const semExt = (n) => n.replace(/\.[^.\/]+$/, '');
const SUFIXO = /[._-](512kb|720p|480p|360p|leve)$/i; // 512kb = cópia automática do Archive; 720p/480p/360p/leve = nome que você der ao arquivo mais leve
const ehLeve = (f) => /512kb/i.test(String(f.format || '')) || SUFIXO.test(semExt(f.name || ''));

async function acharLeve(url) {
  const p = partes(url);
  if (!p) return null;
  const arquivos = await metadados(p.id);
  const original = arquivos.find((f) => f.name === p.nome);
  const base = semExt(p.nome);
  const leves = arquivos.filter((f) => ehLeve(f) && f.name !== p.nome && /\.mp4$/i.test(f.name));
  // precisa ser a cópia DESTE arquivo (mesmo nome-base), para a legenda e a duração baterem
  if (globalThis.__diag === undefined) globalThis.__diag = 0;
  if (globalThis.__diag < 8) { globalThis.__diag++; console.log(`[diag] ${p.id} :: ${p.nome} :: ${arquivos.filter((f) => /\.(mp4|m4v|mkv|webm|ogv|avi)$/i.test(f.name)).map((f) => `${f.name} [${f.format}|${f.source}|${Math.round(Number(f.size || 0) / 1048576)}MB]`).join(' ; ') || 'sem video'}`); }
  const par = leves.find((f) => semExt(f.name).replace(SUFIXO, '') === base);
  if (!par) return null;
  const mb = par.size ? Math.round(Number(par.size) / 1048576) : null;
  if (original?.size && par.size && Number(par.size) >= Number(original.size)) return null; // não é mais leve
  const link = `https://archive.org/download/${encodeURIComponent(p.id)}/${par.name.split('/').map(encodeURIComponent).join('/')}`;
  try {
    const r = await fetch(link, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(20000) });
    if (!r.ok) return null;
  } catch { return null; }
  return { url_leve: link, formato: par.format || null, tamanho_mb: mb };
}

async function gravar(linhas) {
  for (let i = 0; i < linhas.length; i += 200) {
    const r = await fetch(`${URL_SB}/rest/v1/video_variantes?on_conflict=tipo,content_id`, {
      method: 'POST', headers: { ...hdr, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(linhas.slice(i, i + 200))
    });
    if (!r.ok) throw new Error(`gravar: ${r.status} ${await r.text()}`);
  }
}

const itens = [];
if (SO !== 'episodios') for (const f of await ler('cinema', 'id,url', 'type=eq.movie&url=like.*archive.org*', 'id.desc')) itens.push({ tipo: 'filme', id: f.id, url: f.url });
if (SO !== 'filmes') for (const e of await ler('episodios', 'id_n,arquivo', 'arquivo=like.*archive.org*', 'id_n.desc')) itens.push({ tipo: 'episodio', id: e.id_n, url: e.arquivo });
const alvo = NOVOS > 0 ? itens.slice(0, NOVOS) : itens;
console.log(`Verificando ${alvo.length} vídeos…`);

const achados = [];
let n = 0;
for (const it of alvo) {
  n++;
  try {
    const leve = await acharLeve(it.url);
    if (leve) { achados.push({ tipo: it.tipo, content_id: it.id, ...leve, verificado_em: new Date().toISOString() }); console.log(`✔ ${it.tipo} ${it.id}: ${leve.tamanho_mb ?? '?'} MB`); }
  } catch (e) { console.log(`! ${it.tipo} ${it.id}: ${e.message}`); }
  if (n % 50 === 0) console.log(`… ${n}/${alvo.length} (${achados.length} com versão leve)`);
  await dorme(PAUSA);
}
console.log(`\nVersão leve encontrada em ${achados.length} de ${alvo.length}.`);
if (GRAVAR && achados.length) { await gravar(achados); console.log('Gravado em video_variantes.'); }
else if (!GRAVAR) console.log('(teste: nada foi gravado; use --gravar)');
