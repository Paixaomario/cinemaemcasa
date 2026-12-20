// Teste ponta a ponta (login → Home → abrir um filme → player). USE SEMPRE UMA CONTA DE TESTE.
// Uso: SITE=https://seu-site.vercel.app E2E_EMAIL=teste@exemplo.com E2E_SENHA=*** node scripts/e2e.mjs
import { chromium } from 'playwright';

const { SITE, E2E_EMAIL, E2E_SENHA } = process.env;
if (!SITE || !E2E_EMAIL || !E2E_SENHA) { console.error('Defina SITE, E2E_EMAIL e E2E_SENHA (conta de TESTE).'); process.exit(2); }

const navegador = await chromium.launch();
const pagina = await navegador.newPage();
const falhas = [];
const passo = async (nome, fn) => { try { await fn(); console.log('OK  ', nome); } catch (e) { falhas.push(nome); console.log('FALHA', nome, '-', String(e.message).split('\n')[0]); } };

await passo('login', async () => {
  await pagina.goto(`${SITE}/login`);
  await pagina.fill('input[type=email]', E2E_EMAIL);
  await pagina.fill('input[type=password]', E2E_SENHA);
  await pagina.click('button[type=submit]');
  await pagina.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 });
});
await passo('home mostra capas', async () => {
  await pagina.goto(SITE);
  await pagina.waitForSelector('a[href^="/filmes/"]', { timeout: 15000 });
});
await passo('página do filme abre', async () => {
  await pagina.click('a[href^="/filmes/"]');
  await pagina.waitForSelector('h1', { timeout: 15000 });
});
await passo('status responde', async () => {
  await pagina.goto(`${SITE}/status`);
  await pagina.waitForSelector('text=Tudo funcionando', { timeout: 10000 });
});
await navegador.close();
process.exit(falhas.length ? 1 : 0);
