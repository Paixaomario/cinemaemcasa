// Teste de navegação ponta a ponta (login -> perfil -> início -> abrir título -> tela de assistir).
// Roda no SEU computador contra o site publicado (ou local), com uma conta de TESTE:
//   TESTE_URL=https://seu-site.vercel.app TESTE_EMAIL=teste@exemplo.com TESTE_SENHA=xxxx \
//   node scripts/teste-navegacao.mjs
// Requer:  npm i -D playwright && npx playwright install chromium   (uma vez)
import { chromium } from 'playwright';

const URL_BASE = (process.env.TESTE_URL || 'http://localhost:3000').replace(/\/$/, '');
const { TESTE_EMAIL, TESTE_SENHA } = process.env;
if (!TESTE_EMAIL || !TESTE_SENHA) {
  console.error('Defina TESTE_EMAIL e TESTE_SENHA (use uma conta de teste, nunca a principal).');
  process.exit(1);
}

let falhas = 0;
async function passo(nome, fn) {
  try {
    await fn();
    console.log('OK   ', nome);
  } catch (e) {
    falhas++;
    console.log('FALHA', nome, '-', String(e.message).split('\n')[0]);
    // diagnóstico: onde o navegador estava e o que aparecia na tela
    try {
      const corpo = (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 300);
      console.log('      página:', page.url());
      console.log('      texto na tela:', corpo);
      const arq = `falha-${falhas}.png`;
      await page.screenshot({ path: arq });
      console.log('      foto da tela salva em', arq);
    } catch { /* sem diagnóstico */ }
  }
}

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 390, height: 800 } })).newPage();

await passo('sem login, a Home redireciona para /login', async () => {
  await page.goto(URL_BASE + '/');
  await page.waitForURL('**/login**', { timeout: 15000 });
});
await passo('faz login', async () => {
  await page.fill('input[type=email]', TESTE_EMAIL);
  await page.fill('input[type=password]', TESTE_SENHA);
  await page.click('button[type=submit]');
  await page.waitForURL('**/perfil**', { timeout: 20000 });
});
await passo('escolhe o primeiro perfil e abre a Home', async () => {
  await page.locator('main button, main [role=button]').first().click();
  await page.waitForURL(URL_BASE + '/', { timeout: 20000 });
});
await passo('Home mostra capas', async () => {
  await page.waitForSelector('a[href^="/filmes/"]:not([href$="/assistir"]), a[href^="/series/"]', { timeout: 20000 });
});
await passo('abre a página de um título', async () => {
  await page.locator('a[href^="/filmes/"]:not([href$="/assistir"])').first().click();
  await page.waitForURL('**/filmes/**', { timeout: 30000 });
  await page.waitForSelector('a[href$="/assistir"]', { timeout: 40000 });
});
await passo('abre a tela de assistir com o player', async () => {
  await page.locator('a[href$="/assistir"]').first().click();
  await page.waitForURL('**/assistir**', { timeout: 15000 });
  await page.waitForSelector('video', { timeout: 15000 });
});
await passo('histórico abre', async () => {
  await page.goto(URL_BASE + '/historico');
  await page.waitForSelector('text=Meu histórico', { timeout: 15000 });
});
await passo('busca mostra resultados em grade', async () => {
  await page.goto(URL_BASE + '/busca');
  await page.fill('input[aria-label="Buscar filmes e séries"]', 'a');
  await page.waitForSelector('a[href^="/filmes/"]:not([href$="/assistir"]), a[href^="/series/"]', { timeout: 15000 });
});

await browser.close();
console.log(falhas ? `\n${falhas} passo(s) falharam.` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
