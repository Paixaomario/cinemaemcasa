# Launcher CINEMA EM CASA para LG webOS

App nativo (webOS, sem root) que substitui a tela inicial por um painel
escuro com os títulos recém-chegados ao nosso catálogo, clima de
Piracicaba/SP com 7 dias, data/hora, os aplicativos já instalados na TV e as
entradas HDMI. Não exige root — instala pelo Modo Desenvolvedor oficial da LG.

## Instalar na TV (a partir do seu computador)

1. Na TV: abra **Developer Mode** (instale pela LG Content Store se não tiver),
   entre com sua conta de desenvolvedor LG ([webostv.developer.lge.com](https://webostv.developer.lge.com)),
   ligue **Dev Mode Status**. Depois que a TV reiniciar, abra **Developer Mode**
   de novo e ligue **Key Server** — anote o IP e a senha de 6 caracteres
   mostrados na tela.
2. No seu computador (mesma rede Wi-Fi da TV), com Python e OpenSSH instalados:
   ```bash
   git clone https://github.com/Paixaomario/cinemaemcasa.git
   cd cinemaemcasa/webos-launcher
   pip install cryptography
   python scripts/install.py
   ```
   O script encontra a TV sozinho na rede, pede a senha de 6 caracteres,
   empacota e instala. Ao final, o launcher já abre na TV.
3. Na Developer Mode da TV, **desligue o Key Server** (e o Dev Mode, se quiser)
   — a senha de 6 caracteres dá acesso à TV para qualquer um na sua rede
   enquanto estiver ligado.

## Atualizar

Rode `python scripts/install.py` de novo sempre que quiser atualizar para a
versão mais nova do `app/index.html` (aumente `version` em `app/appinfo.json`
antes, para a TV reconhecer como atualização).

## Abrir o launcher

Sem root, a TV não tem como abrir um app sozinho ao ligar nem redefinir o
botão Home. Use o ícone do "CINEMA EM CASA" na lista de apps da TV, ou
associe-o a um botão numérico do controle (segurar o número e escolher o app,
quando o seu modelo/controle oferecer essa opção nativa da LG).

## O que vem de onde

- **Recém-chegados:** `GET /api/launcher/recentes` no próprio site
  (`app/api/launcher/recentes/route.ts`), que lê `search_catalog` no Supabase
  — sempre os títulos mais novos primeiro, então o mais antigo sai sozinho a
  cada título novo adicionado. Nunca mostra nada fora do nosso banco.
- **Clima:** Open-Meteo (gratuito, sem chave), fixo em Piracicaba/SP.
- **Apps instalados / HDMI:** lidos da própria TV via
  `luna://com.webos.applicationManager` (`listLaunchPoints`), sem nenhuma
  lista fixa de serviços de streaming.
- **Botão Assistir:** abre a página do título no site (`cinemaemcasa.vercel.app`)
  no navegador da TV.

Ver `THIRD-PARTY-NOTICE.md` para os créditos dos scripts de instalação.
