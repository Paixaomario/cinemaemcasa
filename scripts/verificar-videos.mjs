/**
 * Relatório de vídeos com problema: testa cada link da coluna `url`
 * (filmes) e `arquivo` (episódios) do Supabase e, se o `ffprobe` estiver
 * instalado, confere o codec (só H.264 toca em todos os navegadores).
 * SÓ LÊ o banco.
 *
 * Como rodar (no seu computador/servidor, onde o ffmpeg está instalado):
 *   NEXT_PUBLIC_SUPABASE_URL="https://SEU-PROJETO.supabase.co" \
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY="(chave anon)" \
 *   node scripts/verificar-videos.mjs --limite=200 --codec
 *
 * Opções: --limite=N (padrão 100) · --inicio=N (pular os N primeiros) ·
 *         --codec (também confere o codec com ffprobe) · --episodios
 * Saída: relatorio-videos.csv (id;titulo;status;codec;url)
 */
import { execFile } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
const exec = promisify(execFile);

const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CHAVE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!URL_SB || !CHAVE) {
  console.error('Faltam NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY.');
  process.exit(1);
}
const arg = (nome, padrao) => Number((process.argv.find((a) => a.startsWith(`--${nome}=`)) || '').split('=')[1]) || padrao;
const LIMITE = arg('limite', 100);
const INICIO = arg('inicio', 0);
const CODEC = process.argv.includes('--codec');
const EPISODIOS = process.argv.includes('--episodios');

const tabela = EPISODIOS ? 'episodios' : 'cinema';
const colId = EPISODIOS ? 'id_n' : 'id';
const colUrl = EPISODIOS ? 'arquivo' : 'url';
const r = await fetch(`${URL_SB}/rest/v1/${tabela}?select=${colId},titulo,${colUrl}&order=${colId}.asc&offset=${INICIO}&limit=${LIMITE}`, {
  headers: { apikey: CHAVE, Authorization: `Bearer ${CHAVE}` }
});
if (!r.ok) {
  console.error('Erro ao ler o banco:', r.status, await r.text());
  process.exit(1);
}
const itens = await r.json();

const normalizar = (u) => {
  let url = (u || '').trim().replace(/^http:\/\//i, 'https://');
  const m = url.match(/^https:\/\/ia\d+\.[a-z]+\.archive\.org\/\d+\/items\/([^/]+)\/(.+)$/i);
  return m ? `https://archive.org/download/${m[1]}/${m[2]}` : url;
};

const linhas = ['id;titulo;status;codec;url'];
let ruins = 0;
for (const it of itens) {
  const url = normalizar(it[colUrl]);
  let status = 'sem-url';
  let codec = '';
  if (url) {
    try {
      const res = await fetch(url, { method: 'GET', headers: { Range: 'bytes=0-1' }, redirect: 'follow' });
      status = String(res.status);
    } catch (e) {
      status = 'erro-rede';
    }
    if (CODEC && (status === '200' || status === '206')) {
      try {
        const { stdout } = await exec('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name', '-of', 'csv=p=0', url], { timeout: 60000 });
        codec = stdout.trim();
      } catch {
        codec = 'ffprobe-falhou';
      }
    }
  }
  const problema = !(status === '200' || status === '206') || (codec && codec !== 'h264' && codec !== 'ffprobe-falhou');
  if (problema) ruins++;
  linhas.push([it[colId], `"${(it.titulo || '').replace(/"/g, '""')}"`, status, codec, url].join(';'));
  console.log(`${problema ? 'PROBLEMA' : 'ok      '} ${it[colId]} ${it.titulo || ''} [${status}${codec ? ' ' + codec : ''}]`);
}
await writeFile('relatorio-videos.csv', linhas.join('\n'));
console.log(`\n${itens.length} testados, ${ruins} com problema. Relatório: relatorio-videos.csv`);
