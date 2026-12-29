/**
 * CORRIGIR LINKS DO ARCHIVE.ORG — roda no GitHub (que alcança o Archive.org), sem depender do seu PC.
 * Para cada filme/episódio que ainda usa link direto de servidor (https://iaNNN.us.archive.org/NN/items/<item>/<arquivo>),
 * troca pelo link estável https://archive.org/download/<item>/<arquivo>, SOMENTE se:
 *   1) o item existe no Archive.org e o arquivo de MESMO NOME está nele (ou um nome idêntico ignorando maiúsculas/símbolos, e único);
 *   2) o link novo abre de verdade (leitura dos primeiros bytes, com novas tentativas).
 * Nunca troca por "arquivo parecido" de outro episódio. Cada troca guarda backup em video_url_backup
 * (desfazer: select desfazer_normalizacao_urls(); no Supabase). Só ESCREVE em cinema.url / episodios.arquivo (dado, não estrutura)
 * e em video_url_backup. Sem --aplicar só mostra o que faria.
 */
const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CHAVE = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_SB || !CHAVE) { console.error('Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.'); process.exit(1); }
const APLICAR = process.argv.includes('--aplicar');
const hdr = { apikey: CHAVE, Authorization: `Bearer ${CHAVE}`, 'Content-Type': 'application/json' };
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const DIRETO = /^https?:\/\/ia\d+\.us\.archive\.org\/+\d+\/items\/([^/]+)\/(.+?)(?:\?.*)?$/i;

async function ler(tabela, cols, filtro, ordem) {
  const out = [];
  for (let de = 0; ; de += 1000) {
    const r = await fetch(`${URL_SB}/rest/v1/${tabela}?select=${cols}&${filtro}&order=${ordem}&offset=${de}&limit=1000`, { headers: hdr });
    if (!r.ok) throw new Error(`${tabela}: ${r.status} ${await r.text()}`);
    const l = await r.json();
    out.push(...l);
    if (l.length < 1000) break;
  }
  return out;
}

const meta = new Map();
async function arquivosDoItem(id) {
  if (meta.has(id)) return meta.get(id);
  let arqs = null;
  for (let t = 0; t < 4 && arqs === null; t++) {
    try {
      const r = await fetch(`https://archive.org/metadata/${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(40000) });
      if (r.ok) arqs = ((await r.json()).files || []).map((f) => f.name);
      else if (r.status === 404) arqs = [];
      else await dorme(3000 * (t + 1));
    } catch { await dorme(3000 * (t + 1)); }
  }
  meta.set(id, arqs); // null = não deu para consultar (não decide nada)
  return arqs;
}

async function abre(url) {
  for (let t = 1; t <= 3; t++) {
    try {
      const r = await fetch(url, { headers: { Range: 'bytes=0-4095' }, signal: AbortSignal.timeout(45000), redirect: 'follow' });
      if ((r.status === 200 || r.status === 206)) {
        const b = new Uint8Array(await r.arrayBuffer());
        if (b.length >= 1000) return true;
      }
      if (r.status === 404 || r.status === 410) return false;
    } catch { /* tenta de novo */ }
    await dorme(4000 * t);
  }
  return false;
}

const chave = (n) => n.toLowerCase().replace(/\.[^.]+$/, '').replace(/[^a-z0-9]+/g, '');
const ext = (n) => (n.match(/\.[^.]+$/) || [''])[0].toLowerCase();
const codifica = (n) => n.split('/').map(encodeURIComponent).join('/');

const itens = [];
for (const f of await ler('cinema', 'id,titulo,url', 'type=eq.movie&url=like.*archive.org*', 'id'))
  itens.push({ tabela: 'cinema', col: 'url', pk: 'id', ref: String(f.id), rotulo: f.titulo, url: f.url });
for (const e of await ler('episodios', 'id_n,arquivo,numero_episodio,temporada_id', 'arquivo=like.*archive.org*', 'id_n'))
  itens.push({ tabela: 'episodios', col: 'arquivo', pk: 'id_n', ref: String(e.id_n), rotulo: `episódio ${e.id_n}`, url: e.arquivo });

const alvos = itens.filter((i) => i.url && !i.url.includes(',') && DIRETO.test(i.url));
console.log(`Itens com link direto de servidor: ${alvos.length} (de ${itens.length} no Archive.org)`);
const cont = { corrigido: 0, item_removido: 0, arquivo_ausente: 0, nao_abre: 0, sem_consulta: 0, ja_mudou: 0 };
const relatorio = [];
let fila = [...alvos];
async function trabalhador() {
  while (fila.length) {
    const it = fila.shift();
    const m = DIRETO.exec(it.url);
    const id = m[1];
    let nome; try { nome = decodeURIComponent(m[2]); } catch { nome = m[2]; }
    const arqs = await arquivosDoItem(id);
    let situ; let nova = null;
    if (arqs === null) situ = 'sem_consulta';
    else if (arqs.length === 0) situ = 'item_removido';
    else {
      let alvo = arqs.includes(nome) ? nome : null;
      if (!alvo) {
        const iguais = arqs.filter((a) => ext(a) === ext(nome) && chave(a) === chave(nome));
        if (iguais.length === 1) alvo = iguais[0];
      }
      if (!alvo) situ = 'arquivo_ausente';
      else {
        nova = `https://archive.org/download/${id}/${codifica(alvo)}`;
        situ = (await abre(nova)) ? 'corrigido' : 'nao_abre';
      }
    }
    if (situ === 'corrigido' && APLICAR) {
      const b = await fetch(`${URL_SB}/rest/v1/video_url_backup`, { method: 'POST', headers: { ...hdr, Prefer: 'return=minimal' }, body: JSON.stringify({ tabela: it.tabela, ref_id: it.ref, url_antiga: it.url, url_nova: nova }) });
      if (!b.ok) { console.log(`   backup falhou (${b.status}); não troquei ${it.tabela} ${it.ref}`); situ = 'sem_consulta'; }
      else {
        // troca condicionada ao valor antigo: se alguém mudou nesse meio tempo, não toca
        const u = await fetch(`${URL_SB}/rest/v1/${it.tabela}?${it.pk}=eq.${it.ref}&${it.col}=eq.${encodeURIComponent(it.url)}`, { method: 'PATCH', headers: { ...hdr, Prefer: 'return=representation' }, body: JSON.stringify({ [it.col]: nova }) });
        const linhas = u.ok ? await u.json() : [];
        if (!linhas.length) {
          situ = 'ja_mudou';
          await fetch(`${URL_SB}/rest/v1/video_url_backup?tabela=eq.${it.tabela}&ref_id=eq.${it.ref}&url_nova=eq.${encodeURIComponent(nova)}&desfeito_em=is.null`, { method: 'DELETE', headers: hdr });
        }
      }
    }
    cont[situ]++;
    relatorio.push(`${situ}\t${it.tabela}\t${it.ref}\t${id}\t${nome}`);
    if ((alvos.length - fila.length) % 50 === 0) console.log(`  ${alvos.length - fila.length}/${alvos.length}`, JSON.stringify(cont));
  }
}
await Promise.all([trabalhador(), trabalhador(), trabalhador()]);
console.log(APLICAR ? '\n=== APLICADO ===' : '\n=== SIMULAÇÃO (nada foi gravado) ===');
console.log(JSON.stringify(cont, null, 1));
console.log('\nsituacao\ttabela\tid\titem\tarquivo');
console.log(relatorio.filter((l) => !l.startsWith('corrigido')).sort().join('\n'));
