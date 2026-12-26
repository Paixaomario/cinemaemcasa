/**
 * DETECTOR DE ABERTURA DE SÉRIES (roda no SEU computador; precisa de ffmpeg e Node 18+).
 * Como funciona: pega os primeiros minutos do áudio de alguns episódios da mesma série e procura o trecho
 * que se repete (a música/vinheta de abertura). O início/fim desse trecho vira o botão "Pular abertura".
 * Só LÊ os vídeos (baixa uns minutos de áudio de cada) e só grava na tabela marcas_abertura (nossa).
 *
 *   NEXT_PUBLIC_SUPABASE_URL="https://ebbuobnltsrvqxayrulk.supabase.co" \
 *   SUPABASE_SERVICE_ROLE_KEY="(sua chave service_role — só no seu terminal, nunca em arquivo)" \
 *   node scripts/detectar-aberturas.mjs [--gravar] [--refazer] [--serie=ID] [--max=20]
 *
 *   Sem --gravar: só mostra o que encontrou (e imprime os comandos SQL). Séries que já têm marca são puladas (use --refazer).
 *   Teste local sem banco:  node scripts/detectar-aberturas.mjs --teste=ep1.mp4,ep2.mp4,ep3.mp4
 */
import { spawn } from 'node:child_process';

const arg = (n, p) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : p; };
const GRAVAR = process.argv.includes('--gravar');
const REFAZER = process.argv.includes('--refazer');
const SERIE = arg('serie', '');
const MAX = Number(arg('max', 1000));
const TESTE = arg('teste', '');
const MINUTOS = 8;           // quanto do início de cada episódio analisar
const SR = 8000;             // taxa do áudio
const FRAME = 0.5;           // segundos por "impressão digital"
const FREQS = [220, 300, 400, 530, 700, 930, 1230, 1630, 2150, 2850];
const MIN_ABERTURA = 12, MAX_ABERTURA = 150;

function pcm(entrada) {
  return new Promise((ok, erro) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-t', String(MINUTOS * 60), '-i', entrada, '-vn', '-ac', '1', '-ar', String(SR), '-f', 's16le', '-'], { stdio: ['ignore', 'pipe', 'pipe'] });
    const partes = []; let e = '';
    p.stdout.on('data', (d) => partes.push(d)); p.stderr.on('data', (d) => (e += d));
    p.on('error', erro);
    p.on('close', () => { const b = Buffer.concat(partes); b.length ? ok(new Int16Array(b.buffer, b.byteOffset, Math.floor(b.length / 2))) : erro(new Error(e.slice(0, 200) || 'sem áudio')); });
  });
}

// Impressão digital: energia (log, normalizada) em bandas por quadro de 0,5 s (Goertzel).
function impressao(a) {
  const n = Math.floor(SR * FRAME), quadros = Math.floor(a.length / n), out = [];
  const coef = FREQS.map((f) => 2 * Math.cos((2 * Math.PI * f) / SR));
  for (let q = 0; q < quadros; q++) {
    const v = new Float64Array(FREQS.length);
    for (let k = 0; k < FREQS.length; k++) {
      let s1 = 0, s2 = 0;
      for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n); const s = a[q * n + i] / 32768 * w + coef[k] * s1 - s2; s2 = s1; s1 = s; }
      v[k] = Math.log(1e-9 + s1 * s1 + s2 * s2 - coef[k] * s1 * s2);
    }
    let m = 0; for (const x of v) m += x; m /= v.length;
    let sd = 0; for (const x of v) sd += (x - m) ** 2; sd = Math.sqrt(sd / v.length) || 1;
    out.push(Array.from(v, (x) => (x - m) / sd));
  }
  return out;
}
const sim = (x, y) => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * y[i]; return s / x.length; };

// Procura o maior trecho em comum entre dois episódios (qualquer deslocamento). Devolve início/fim no episódio A (em segundos).
function trechoComum(A, B) {
  let melhor = null;
  const maxLag = Math.min(A.length, B.length) - 1;
  for (let lag = -maxLag; lag <= maxLag; lag++) {
    let ini = -1, ult = -1, falhas = 0;
    const fecha = () => {
      if (ini >= 0) {
        const dur = (ult - ini + 1) * FRAME;
        if (dur >= MIN_ABERTURA && dur <= MAX_ABERTURA && (!melhor || dur > melhor.dur)) melhor = { dur, a: ini * FRAME, b: (ini + lag) * FRAME, fim: (ult + 1) * FRAME };
      }
      ini = -1; falhas = 0;
    };
    for (let i = Math.max(0, -lag); i < A.length && i + lag < B.length; i++) {
      if (sim(A[i], B[i + lag]) > 0.8) { if (ini < 0) ini = i; ult = i; falhas = 0; }
      else if (ini >= 0 && ++falhas > 2) fecha();
    }
    fecha();
  }
  return melhor;
}

const mediana = (l) => { const s = [...l].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

export async function detectar(entradas) {
  const imp = [];
  for (const e of entradas) { try { imp.push(impressao(await pcm(e))); } catch (x) { console.log('   (pulado: ' + x.message + ')'); } }
  if (imp.length < 2) return null;
  const achados = [];
  for (let i = 0; i < imp.length; i++) for (let j = i + 1; j < imp.length; j++) {
    const t = trechoComum(imp[i], imp[j]);
    if (t) achados.push({ ini: t.a, fim: t.a + t.dur });
  }
  const pares = (imp.length * (imp.length - 1)) / 2;
  if (achados.length < Math.max(1, Math.ceil(pares / 2))) return null; // precisa aparecer em pelo menos metade dos pares
  return { inicio: Math.max(0, Math.round(mediana(achados.map((a) => a.ini)))), fim: Math.round(mediana(achados.map((a) => a.fim))), confianca: achados.length + '/' + pares };
}

async function principal() {
  if (TESTE) { console.log(await detectar(TESTE.split(','))); return; }
  const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL, CH = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!URL_SB || !CH) { console.error('Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no terminal.'); process.exit(1); }
  const h = { apikey: CH, Authorization: `Bearer ${CH}`, 'Content-Type': 'application/json' };
  const get = async (p) => { const r = await fetch(`${URL_SB}/rest/v1/${p}`, { headers: h }); if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); };
  let series = await get('series?select=id_n,titulo&order=id_n' + (SERIE ? `&id_n=eq.${SERIE}` : ''));
  const ja = new Set((await get('marcas_abertura?select=serie_id')).map((m) => m.serie_id));
  if (!REFAZER && !SERIE) series = series.filter((s) => !ja.has(s.id_n));
  series = series.slice(0, MAX);
  console.log(`${series.length} série(s) para analisar.`);
  const sql = [];
  for (const s of series) {
    const temps = await get(`temporadas?select=id_n,numero_temporada&serie_id=eq.${s.id_n}&order=numero_temporada&limit=1`);
    if (!temps[0]) continue;
    const eps = (await get(`episodios?select=arquivo,numero_episodio&temporada_id=eq.${temps[0].id_n}&order=numero_episodio&limit=4`)).filter((e) => e.arquivo);
    process.stdout.write(`• ${s.titulo} (${eps.length} ep.) … `);
    if (eps.length < 2) { console.log('poucos episódios'); continue; }
    const r = await detectar(eps.map((e) => e.arquivo));
    if (!r) { console.log('não encontrei abertura'); continue; }
    console.log(`abertura ${r.inicio}s–${r.fim}s (confiança ${r.confianca})`);
    sql.push(`insert into marcas_abertura(serie_id,inicio,fim,atualizado_em) values (${s.id_n},${r.inicio},${r.fim},now()) on conflict (serie_id) do update set inicio=excluded.inicio, fim=excluded.fim, atualizado_em=now();`);
    if (GRAVAR) {
      const rr = await fetch(`${URL_SB}/rest/v1/marcas_abertura?on_conflict=serie_id`, { method: 'POST', headers: { ...h, Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ serie_id: s.id_n, inicio: r.inicio, fim: r.fim, atualizado_em: new Date().toISOString() }) });
      console.log(rr.ok ? '   gravado ✔' : '   erro ao gravar: ' + rr.status);
    }
  }
  if (!GRAVAR && sql.length) console.log('\n-- Para gravar, rode de novo com --gravar, ou execute:\n' + sql.join('\n'));
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) principal().catch((e) => { console.error(e); process.exit(1); });
