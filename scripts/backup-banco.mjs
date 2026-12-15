/**
 * Backup do catálogo (cinema, series, temporadas, episodios, home_sections)
 * em arquivos JSON dentro de backup/AAAA-MM-DD/. Só LÊ o banco.
 *
 * Uso:
 *   NEXT_PUBLIC_SUPABASE_URL="https://SEU-PROJETO.supabase.co" \
 *   SUPABASE_SERVICE_ROLE_KEY="(service_role)" \
 *   node scripts/backup-banco.mjs
 * (também funciona só com a chave anon em NEXT_PUBLIC_SUPABASE_ANON_KEY, se
 *  as tabelas forem públicas para leitura.)
 * Saída: backup/AAAA-MM-DD/<tabela>.json — guarde fora do repositório público.
 * Se faltar variável, sai sem erro (útil no GitHub Actions sem secrets).
 */
import { mkdir, writeFile } from 'node:fs/promises';

const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CHAVE = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!URL_SB || !CHAVE) {
  console.log('Sem credenciais configuradas — backup ignorado.');
  process.exit(0);
}

const TABELAS = ['cinema', 'series', 'temporadas', 'episodios', 'home_sections'];
const PAGINA = 1000; // limite do PostgREST
const pasta = `backup/${new Date().toISOString().slice(0, 10)}`;
await mkdir(pasta, { recursive: true });

for (const tabela of TABELAS) {
  const linhas = [];
  for (let de = 0; ; de += PAGINA) {
    const r = await fetch(`${URL_SB}/rest/v1/${tabela}?select=*`, {
      headers: { apikey: CHAVE, Authorization: `Bearer ${CHAVE}`, Range: `${de}-${de + PAGINA - 1}` }
    });
    if (!r.ok) {
      console.log(`  ${tabela}: erro ${r.status} — tabela ignorada.`);
      break;
    }
    const lote = await r.json();
    linhas.push(...lote);
    if (lote.length < PAGINA) break;
  }
  await writeFile(`${pasta}/${tabela}.json`, JSON.stringify(linhas));
  console.log(`  ${tabela}: ${linhas.length} linhas`);
}
console.log(`Backup salvo em ${pasta}/`);
