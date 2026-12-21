// Teste ponta a ponta (login → Home → abrir um filme → player). USE SEMPRE UMA CONTA DE TESTE.
// Uso: SITE=https://seu-site.vercel.app E2E_EMAIL=teste@exemplo.com E2E_SENHA=*** node scripts/e2e.mjs
import { chromium } from 'playwright';

const { SITE, E2E_EMAIL, E2E_SENHA } = process.env;
if (!SITE || !E2E_EMAIL || !E2E_SENHA) { console.error('Defina SITE, E2E_EMAIL e E2E_SENHA (conta de TESTE).'); process.exit(2); }

const navegador = await chromium.launch();
const pagina = await navegador.newPage();
// O pop-up "Instalar app" e a tela de abertura (mín. 6 s) cobrem o site e bloqueiam cliques: marca ambos como já vistos.
await pagina.addInitScript(() => { try { localStorage.setItem('instalar_app_dispensado', String(Date.now())); sessionStorage.setItem('splash_exibida', '1'); } catch {} });
const falhas = [];
const passo = async (nome, fn) => { try { await fn(); console.log('OK  ', nome); } catch (e) { falhas.push(nome); console.log('FALHA', nome, '-', String(e.message).split('\n')[0]); } };

await passo('login', async () => {
  await pagina.goto(`${SITE}/login`);
  await pagina.fill('input[type=email]', E2E_EMAIL);
  await pagina.fill('input[type=password]', E2E_SENHA);
  await pagina.click('button[type=submit]');
  try {
    await pagina.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 });
  } catch (e) {
    const msg = (await pagina.locator('form p.text-red-400, form p.text-gold').allInnerTexts()).join(' | ');
    throw new Error(`o site respondeu: "${msg || 'nenhuma mensagem'}" (confira e-mail/senha da conta de TESTE; ela precisa existir e estar confirmada)`);
  }
});
if (falhas.length) { console.log('\nSem login os demais passos não fazem sentido. Corrija a conta de teste e rode de novo.'); await navegador.close(); process.exit(1); }
await passo('home mostra capas', async () => {
  await pagina.goto(SITE, { waitUntil: 'load' });
  await pagina.waitForTimeout(4000);
  if (new URL(pagina.url()).pathname.startsWith('/perfil')) {
    try {
      // 1º perfil da fileira (evita "+ Adicionar perfil" e os botões de ajuste); dispatchEvent ignora sobreposições visuais
      await pagina.locator('div.flex-wrap > button.focusable').first().dispatchEvent('click', undefined, { timeout: 10000 });
      await pagina.waitForURL((u) => !u.pathname.startsWith('/perfil'), { timeout: 15000 });
    } catch (e) {
      await pagina.screenshot({ path: 'e2e-perfil.png' });
      const txt = (await pagina.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 300);
      const botoes = await pagina.locator('button').allInnerTexts();
      throw new Error(`tela de perfis sem botão clicável em ${pagina.url()}. Texto: "${txt}". Botões: ${JSON.stringify(botoes.slice(0, 10))}. Captura: e2e-perfil.png`);
    }
    await pagina.waitForTimeout(4000);
  }
  const inicio = Date.now();
  const achou = await pagina.waitForSelector('a[href*="/filmes/"], a[href*="/series/"]', { timeout: 40000 }).then(() => true).catch(() => false);
  console.log(`      (capas apareceram após ${Math.round((Date.now() - inicio) / 1000)} s de espera extra)`);
  if (!achou) {
    await pagina.screenshot({ path: 'e2e-home.png', fullPage: false });
    const txt = (await pagina.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 300);
    throw new Error(`nenhuma capa encontrada em ${pagina.url()}. Texto da tela: "${txt}". Captura salva em e2e-home.png`);
  }
});
await passo('página do filme abre', async () => {
  const href = await pagina.locator('a[href^="/filmes/"]').first().getAttribute('href', { timeout: 10000 });
  if (!href) throw new Error('nenhum link de filme na Home');
  await pagina.goto(`${SITE}${href}`, { waitUntil: 'load' });
  await pagina.waitForSelector('h1', { timeout: 15000 });
});
await passo('status responde', async () => {
  await pagina.goto(`${SITE}/status`);
  try { await pagina.waitForSelector('text=Tudo funcionando', { timeout: 10000 }); } catch (e) {
    const txt = (await pagina.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 200);
    throw new Error(`em ${pagina.url()} a tela mostrou: "${txt}"`);
  }
});
await navegador.close();
process.exit(falhas.length ? 1 : 0);
