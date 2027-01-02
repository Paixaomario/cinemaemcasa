import type { Metadata, Viewport } from 'next';
import { SetasFileira } from '@/components/SetasFileira';
import { SonsInterface } from '@/components/SonsInterface';
import { BrilhoNoScroll } from '@/components/BrilhoNoScroll';
import { VibracaoToque } from '@/components/VibracaoToque';
import { TemaSazonal } from '@/components/TemaSazonal';
import { RastroAparelho } from '@/components/RastroAparelho';
import { Inter, Poppins, Fraunces } from 'next/font/google';
import './globals.css';
import { Sidebar } from '@/components/Sidebar';
import { BottomNav } from '@/components/BottomNav';
import { QualidadeAuto } from '@/components/QualidadeAuto';
import { EscalaTextoAplicar } from '@/components/EscalaTexto';
import { ReceptorControle } from '@/components/ReceptorControle';
import { AlertaConta } from '@/components/AlertaConta';
import { MiniPlayer } from '@/components/MiniPlayer';
import { ModoCinema } from '@/components/ModoCinema';
import { FocoMemoria } from '@/components/FocoMemoria';
import { MetricaAbertura } from '@/components/MetricaAbertura';
import { AutoManutencao } from '@/components/AutoManutencao';
import { PlatformProvider } from '@/components/PlatformProvider';
import { HeroPreviewProvider } from '@/components/HeroPreviewContext';
import { SplashScreen } from '@/components/SplashScreen';
import { AvisoOffline } from '@/components/AvisoOffline';
import { InstalarApp } from '@/components/InstalarApp';
import { LimiteTelas } from '@/components/LimiteTelas';
import { TeclaVoltar } from '@/components/TeclaVoltar';
import { TeclasMidiaTV } from '@/components/TeclasMidiaTV';
import { ModoDescanso } from '@/components/ModoDescanso';
import { GuardaPerfil } from '@/components/GuardaPerfil';
import { NovidadesSino } from '@/components/NovidadesSino';
import { SITE_URL, FRASE_SITE, DESCRICAO_SITE } from '@/lib/siteUrl';
import { CaixaSegura as C } from '@/components/CaixaSegura';

// Agente de layout: fontes oficiais do sistema. Inter para textos
// corridos (legível em qualquer tamanho de tela) e Poppins (mais
// encorpada) para títulos de seção/categoria e destaques — mesmo
// princípio usado por apps de streaming AAA.
const inter = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const poppins = Poppins({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-heading',
  display: 'swap'
});

const fraunces = Fraunces({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-titulo', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Cinema em Casa · Filmes e séries em qualquer tela', template: '%s · Cinema em Casa' },
  description: DESCRICAO_SITE,
  applicationName: 'Cinema em Casa',
  openGraph: {
    type: 'website',
    siteName: 'Cinema em Casa',
    locale: 'pt_BR',
    url: SITE_URL,
    title: 'Cinema em Casa · ' + FRASE_SITE,
    description: DESCRICAO_SITE,
    images: [{ url: '/api/og/site?v=2', width: 720, height: 378, alt: 'Cinema em Casa — ' + FRASE_SITE }]
  },
  twitter: { card: 'summary_large_image', title: 'Cinema em Casa · ' + FRASE_SITE, description: DESCRICAO_SITE, images: ['/api/og/site?v=2'] },
  appleWebApp: { capable: true, title: 'Cinema em Casa', statusBarStyle: 'black-translucent' }
};

// CAUSA RAIZ de vários problemas de mobile reportados (menu lateral
// aparecendo em vez da barra inferior, sistema "parecendo site"): não
// havia uma tag de viewport explícita. Sem ela, o navegador do celular
// assume uma largura de página desktop (~980px) e encolhe tudo — o que
// faz até os breakpoints `md:` do Tailwind se comportarem errado. Este
// export é a forma correta de declarar isso no Next.js (App Router).
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#0b2a45'
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${poppins.variable} ${fraunces.variable}`}>
      <head>
        {/* Compatibilidade com navegadores antigos de TV/projetor (Chrome < 80): precisa rodar ANTES de qualquer outro script. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var g=typeof self!=='undefined'?self:typeof window!=='undefined'?window:this;if(typeof globalThis==='undefined'){try{Object.defineProperty(g,'globalThis',{value:g,configurable:true,writable:true})}catch(e){g.globalThis=g}}var d=function(o,n,f){if(!o[n]){try{Object.defineProperty(o,n,{value:f,configurable:true,writable:true})}catch(e){}}};d(Object,'fromEntries',function(it){var o={};for(var e of it)o[e[0]]=e[1];return o});d(Object,'hasOwn',function(o,k){return Object.prototype.hasOwnProperty.call(o,k)});d(Array.prototype,'flat',function(n){n=n===undefined?1:n;var r=[];(function f(a,l){for(var i=0;i<a.length;i++){if(Array.isArray(a[i])&&l>0)f(a[i],l-1);else r.push(a[i])}})(this,n);return r});d(Array.prototype,'flatMap',function(fn,t){return Array.prototype.map.call(this,fn,t).flat(1)});d(Array.prototype,'at',function(i){i=Math.trunc(i)||0;if(i<0)i+=this.length;return this[i]});d(String.prototype,'at',function(i){i=Math.trunc(i)||0;if(i<0)i+=this.length;return this.charAt(i)});d(String.prototype,'replaceAll',function(a,b){return a instanceof RegExp?this.replace(a,b):this.split(a).join(b)});if(typeof queueMicrotask!=='function'){window.__cecAntigo=1;window.queueMicrotask=function(f){Promise.resolve().then(f)}}var ua=navigator.userAgent;if(/androidtv/i.test(ua)&&screen.width<1700){var VP='width=1920,user-scalable=no,viewport-fit=cover';var vp=function(){var ms=document.querySelectorAll('meta[name=viewport]');if(!ms.length&&document.head){var n=document.createElement('meta');n.name='viewport';document.head.appendChild(n);ms=[n]}for(var i=0;i<ms.length;i++){if(ms[i].getAttribute('content')!==VP)ms[i].setAttribute('content',VP)}};vp();if(window.MutationObserver)new MutationObserver(vp).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['content']});document.addEventListener('DOMContentLoaded',vp)}d(Promise,'allSettled',function(ps){return Promise.all(Array.prototype.map.call(ps,function(p){return Promise.resolve(p).then(function(v){return{status:'fulfilled',value:v}},function(r){return{status:'rejected',reason:r}})}))})}catch(e){}})();"
          }}
        />
        <link rel="preconnect" href="https://www.youtube.com" />
        <link rel="preconnect" href="https://i.ytimg.com" />
        <link rel="dns-prefetch" href="https://archive.org" />
        {/* Ícones: carregados SEM travar a primeira imagem (antes o site esperava o CDN responder; em TV lenta eram segundos).
            Na TV, também liga o "Economia de dados" (banner sem vídeo) na primeira vez, para a navegação ficar leve. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var l=document.createElement('link');l.rel='stylesheet';l.href='https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/dist/tabler-icons.min.css';document.head.appendChild(l);if(/web0s|webos|smart-?tv|tizen|hbbtv|netcast|bravia|androidtv/i.test(navigator.userAgent)&&localStorage.getItem('cec-economia')===null){localStorage.setItem('cec-economia','1')}if(localStorage.getItem('cec-tema')==='claro'&&!/web0s|webos|smart-?tv|tizen/i.test(navigator.userAgent)){document.documentElement.setAttribute('data-tema','claro')}var c=localStorage.getItem('cec-contraste');if(c)document.documentElement.setAttribute('data-contraste',c);var k=localStorage.getItem('cec-capas');if(k)document.documentElement.setAttribute('data-capas',k);var f=localStorage.getItem('cec-legfundo');if(f)document.documentElement.setAttribute('data-legfundo',f)}catch(e){}})();"
          }}
        />
        <noscript>
          <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/dist/tabler-icons.min.css" />
        </noscript>
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
        {/* iOS ignora boa parte do manifest.json — sem essas tags, o
            "Adicionar à Tela de Início" no Safari não fica em modo
            app (aparece a barra do navegador por cima). */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Cinema em Casa" />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body className="bg-black text-white font-sans">
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[300] focus:bg-gold focus:text-black focus:px-4 focus:py-2 focus:rounded">
          Pular para o conteúdo
        </a>
        <C nome="SplashScreen"><SplashScreen /></C>
        <HeroPreviewProvider>
          <PlatformProvider>
            <C nome="Sidebar"><Sidebar /></C>
            <main id="conteudo" className="desk:pl-[var(--sb-w)] pb-24 desk:pb-0">{children}</main>
            <C nome="BottomNav"><BottomNav /></C>
            <C nome="AvisoOffline"><AvisoOffline /></C>
            <C nome="InstalarApp"><InstalarApp /></C>
            <C nome="GuardaPerfil"><GuardaPerfil /></C>
            <C nome="ModoDescanso"><ModoDescanso /></C>
            <C nome="TeclaVoltar"><TeclaVoltar /></C>
            <C nome="TeclasMidiaTV"><TeclasMidiaTV /></C>
            <C nome="LimiteTelas"><LimiteTelas /></C>
            <C nome="NovidadesSino"><NovidadesSino /></C>
            <C nome="MiniPlayer"><MiniPlayer /></C>
            <C nome="AlertaConta"><AlertaConta /></C>
            <C nome="ReceptorControle"><ReceptorControle /></C>
            <C nome="EscalaTextoAplicar"><EscalaTextoAplicar /></C>
            <C nome="QualidadeAuto"><QualidadeAuto /></C>
            <C nome="AutoManutencao"><AutoManutencao /></C>
        <C nome="MetricaAbertura"><MetricaAbertura /></C>
        <C nome="RastroAparelho"><RastroAparelho /></C>
        <C nome="SetasFileira"><SetasFileira /></C>
        <C nome="SonsInterface"><SonsInterface /></C>
        <C nome="BrilhoNoScroll"><BrilhoNoScroll /></C>
        <C nome="VibracaoToque"><VibracaoToque /></C>
        <C nome="TemaSazonal"><TemaSazonal /></C>
        <C nome="FocoMemoria"><FocoMemoria /></C>
        <C nome="ModoCinema"><ModoCinema /></C>
          </PlatformProvider>
        </HeroPreviewProvider>
      </body>
    </html>
  );
}

