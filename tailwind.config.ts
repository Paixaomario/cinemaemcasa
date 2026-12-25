import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      screens: {
        // Aproximação para telas de TV muito grandes (100"+) — normalmente
        // rodando em resoluções de largura maior; ajuste se necessário
        // após testar no seu modelo real de LG webOS.
        tv: '2560px'
      },
      colors: {
        base: '#000000',
        panel: '#0A0A0C',
        card: '#151519',
        cardhover: '#1D1D22',
        border: '#2A2A2E',
        accent: {
          DEFAULT: '#1D4E7A',
          hover: '#256093',
          soft: '#0A0E14'
        },
        gold: {
          DEFAULT: '#E8C97A',
          soft: '#3A2E10'
        },
        textmuted: '#9C9CA6'
      },
      borderRadius: {
        card: '8px'
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        heading: ['var(--font-heading)', 'var(--font-sans)', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        // Sombra leve para as capas não ficarem "sem borda" no fundo preto.
        // Brilho claro e suave atrás da capa (destaca do fundo preto).
        card: '0 0 16px rgba(255,255,255,0.13), 0 4px 10px rgba(0,0,0,0.5)'
      }
    }
  },
  plugins: [
    // "desk": menu lateral só onde há mouse/teclado (computador) ou na TV. Celular e tablet — mesmo
    // na horizontal, quando a largura passa de 768px — usam sempre a barra inferior.
    plugin(({ addVariant }) => {
      addVariant('desk', ['@media (min-width: 768px) and (hover: hover) and (pointer: fine)', 'html[data-tv="1"] &']);
    })
  ]
};

export default config;
