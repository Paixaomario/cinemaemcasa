/**
 * Preenche as capas (coluna `poster`) que estão VAZIAS em `cinema` e
 * `series`, buscando no TMDB pelo tmdb_id. Só altera dados de uma coluna
 * que já existe — não mexe na estrutura das tabelas.
 *
 * COMO RODAR (no seu computador, não na Vercel):
 *   NEXT_PUBLIC_SUPABASE_URL="https://SEU-PROJETO.supabase.co" \
 *   SUPABASE_SERVICE_ROLE_KEY="(sua chave service_role)" \
 *   TMDB_API_READ_TOKEN="(seu token de leitura do TMDB)" \
 *   node scripts/preencher-capas.mjs            # dry-run (só mostra)
 *   ... node scripts/preencher-capas.mjs --aplicar   # grava de verdade
 *
 * Opções: --limite=500 (máximo de títulos por execução; padrão 1000).
 * Nunca coloque essas chaves no código nem faça commit delas.
 */
const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CHAVE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const TMDB = process.env.TMDB_API_READ_TOKEN;
const APLICAR = process.argv.includes('--aplicar');
const LIMITE = Number((process.argv.find((a) => a.startsWith('--limite=')) || '').split('=')[1]) || 1000;

if (!URL_SB || !CHAVE || !TMDB) {
  console.error('Faltam variáveis: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY e TMDB_API_READ_TOKEN.');
  process.exit(1);
}

const sb = async (caminho, opcoes = {}) => {
  const r = await fetch(`${URL_SB}/rest/v1/${caminho}`, {
    ...opcoes,
    headers: { apikey: CHAVE, Authorization: `Bearer ${CHAVE}`, 'Content-Type': 'application/json', ...opcoes.headers }
  });
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${await r.text()}`);
  return r.status === 204 ? null : r.json();
};

const posterTMDB = async (tipo, id) => {
  const r = await fetch(`https://api.themoviedb.org/3/${tipo}/${id}`, { headers: { Authorization: `Bearer ${TMDB}` } });
  if (!r.ok) return null;
  const d = await r.json();
  return d.poster_path ? `https://image.tmdb.org/t/p/w500${d.poster_path}` : null;
};

async function processar({ tabela, chave, tipoTMDB }) {
  const vazios = await sb(
    `${tabela}?select=${chave},titulo,tmdb_id&or=(poster.is.null,poster.eq.)&tmdb_id=not.is.null&order=${chave}.asc&limit=${LIMITE}`
  );
  console.log(`\n${tabela}: ${vazios.length} sem capa (e com tmdb_id).`);
  let ok = 0;
  for (const item of vazios) {
    const poster = await posterTMDB(tipoTMDB, item.tmdb_id);
    if (!poster) {
      console.log(`  [sem capa no TMDB] ${item.titulo}`);
    } else {
      console.log(`  ${item.titulo} -> ${poster}`);
      if (APLICAR) {
        await sb(`${tabela}?${chave}=eq.${item[chave]}`, { method: 'PATCH', body: JSON.stringify({ poster }) });
        ok++;
      }
    }
    await new Promise((r) => setTimeout(r, 250)); // respeita o limite do TMDB
  }
  return ok;
}

console.log(APLICAR ? 'MODO: gravando de verdade.' : 'MODO: dry-run (nada será alterado).');
const a = await processar({ tabela: 'cinema', chave: 'id', tipoTMDB: 'movie' });
const b = await processar({ tabela: 'series', chave: 'id_n', tipoTMDB: 'tv' });
console.log(APLICAR ? `\nGravadas: ${a} filmes e ${b} séries.` : '\nRode de novo com --aplicar para gravar.');
