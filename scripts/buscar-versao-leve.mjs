/**
 * VERSÃO LEVE DOS VÍDEOS — procura, no próprio Archive.org, a cópia menor (derivada, ex.: "512Kb MPEG4") de cada filme/episódio
 * e grava o link na tabela NOVA video_variantes (nada do catálogo é alterado). O site usa essa cópia quando a internet está lenta.
 * A legenda continua sincronizada porque é o mesmo filme, só com menos qualidade.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/buscar-versao-leve.mjs [--gravar] [--so=filmes|episodios] [--novos=30] [--pausa=400]
 *   Nomes aceitos para o arquivo leve (no MESMO item do Archive): <nome>-720p.mp4, <nome>-480p.mp4, <nome>-leve.mp4 (gerados pelo paixaoflix.py), <nome>-360p.mp4 ou <nome>_512kb.mp4.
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
  const m = /archive\.org\/(?:download|details)\/([^/]+)\/(.+?)(?:\?.*)?$/i.exec(String(url || ''))
    || /archive\.org\/+\d+\/items\/([^/]+)\/(.+?)(?:\?.*)?$/i.exec(String(url || '')); // link direto do servidor: https://iaNNNN.us.archive.org/NN/items/<id>/<arquivo>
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
const SUFIXO = /[._-](512kb|720p|480p|360p|leve)$/i; // 512kb = cópia automática do Archive; 720p/480p/360p/leve = nomes gerados pelo paixaoflix.py
const nivelDe = (nome) => {
  const m = SUFIXO.exec(semExt(nome || ''));
  const k = (m ? m[1] : '512kb').toLowerCase();
  return k === '720p' ? '720p' : k === '480p' ? '480p' : 'leve'; // 360p, leve e 512kb = nível "leve"
};
const ehLeve = (f) => /512kb/i.test(String(f.format || '')) || SUFIXO.test(semExt(f.name || ''));

// Devolve uma linha por nível encontrado (720p, 480p, leve) para o MESMO arquivo-base (mesma duração: a legenda continua valendo).
async function acharLeves(url) {
  const p = partes(url);
  if (!p) return [];
  const arquivos = await metadados(p.id);
  const original = arquivos.find((f) => f.name === p.nome);
  const base = semExt(p.nome);
  if (globalThis.__diag === undefined) globalThis.__diag = 0;
  if (globalThis.__diag < 8) { globalThis.__diag++; console.log(`[diag] ${p.id} :: ${p.nome} :: ${arquivos.filter((f) => /\.(mp4|m4v|mkv|webm|ogv|avi)$/i.test(f.name)).map((f) => `${f.name} [${f.format}|${f.source}|${Math.round(Number(f.size || 0) / 1048576)}MB]`).join(' ; ') || 'sem video'}`); }
  const achados = new Map();
  for (const f of arquivos) {
    if (!ehLeve(f) || f.name === p.nome || !/\.mp4$/i.test(f.name)) continue;
    if (semExt(f.name).replace(SUFIXO, '') !== base) continue;
    if (original?.size && f.size && Number(f.size) >= Number(original.size)) continue; // não é mais leve
    const nivel = nivelDe(f.name);
    if (achados.has(nivel)) continue;
    const link = `https://archive.org/download/${encodeURIComponent(p.id)}/${f.name.split('/').map(encodeURIComponent).join('/')}`;
    try {
      const r = await fetch(link, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(20000) });
      if (!r.ok) continue;
    } catch { continue; }
    achados.set(nivel, { nivel, url_leve: link, formato: f.format || null, tamanho_mb: f.size ? Math.round(Number(f.size) / 1048576) : null });
  }
  return [...achados.values()];
}

async function gravar(linhas) {
  for (let i = 0; i < linhas.length; i += 200) {
    const r = await fetch(`${URL_SB}/rest/v1/video_variantes?on_conflict=tipo,content_id,nivel`, {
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
    const leves = await acharLeves(it.url);
    for (const leve of leves) { achados.push({ tipo: it.tipo, content_id: it.id, ...leve, verificado_em: new Date().toISOString() }); console.log(`✔ ${it.tipo} ${it.id} ${leve.nivel}: ${leve.tamanho_mb ?? '?'} MB`); }
  } catch (e) { console.log(`! ${it.tipo} ${it.id}: ${e.message}`); }
  if (n % 50 === 0) console.log(`… ${n}/${alvo.length} (${achados.length} versões leves)`);
  await dorme(PAUSA);
}
console.log(`\n${achados.length} versão(ões) leve(s) encontrada(s) em ${new Set(achados.map((x) => x.tipo + x.content_id)).size} de ${alvo.length} vídeos.`);
if (GRAVAR && achados.length) { await gravar(achados); console.log('Gravado em video_variantes.'); }
else if (!GRAVAR) console.log('(teste: nada foi gravado; use --gravar)');
