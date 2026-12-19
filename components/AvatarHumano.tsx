// Avatares ilustrados de pessoas (estilo dos perfis dos streamings), todos
// desenhados aqui em SVG — sem imagens externas, sem custo de banda.
type Cabelo = 'curto' | 'longo' | 'afro' | 'coque' | 'careca' | 'bob' | 'cacheado' | 'topete' | 'baixo';

interface Def {
  fundo: [string, string];
  pele: string;
  cabelo: string;
  estilo: Cabelo;
  roupa: string;
  oculos?: boolean;
  barba?: boolean;
  crianca?: boolean;
}

export const AVATARES_HUMANOS: Record<string, Def> = {
  p1: { fundo: ['#1D4E7A', '#0e2a44'], pele: '#F1C7A0', cabelo: '#3B2A1E', estilo: 'curto', roupa: '#2E6FA3' },
  p2: { fundo: ['#8B2A2A', '#4a1414'], pele: '#8D5A3C', cabelo: '#15110E', estilo: 'afro', roupa: '#E8C97A' },
  p3: { fundo: ['#5B3A8C', '#2d1c47'], pele: '#F5D3B5', cabelo: '#B5651D', estilo: 'longo', roupa: '#F2F2F2' },
  p4: { fundo: ['#2A6B45', '#143824'], pele: '#C68A5E', cabelo: '#1A1A1A', estilo: 'careca', roupa: '#1D4E7A', barba: true },
  p5: { fundo: ['#B5601E', '#5e300e'], pele: '#6B4228', cabelo: '#0F0C0A', estilo: 'cacheado', roupa: '#8B2A2A' },
  p6: { fundo: ['#A03A74', '#511c3b'], pele: '#E9B98E', cabelo: '#2B1B14', estilo: 'coque', roupa: '#222222', oculos: true },
  p7: { fundo: ['#2B7FA8', '#143f54'], pele: '#FAD9C1', cabelo: '#D9B26F', estilo: 'bob', roupa: '#A03A74' },
  p8: { fundo: ['#8A6D1F', '#453710'], pele: '#A9714B', cabelo: '#1F1F1F', estilo: 'topete', roupa: '#F2F2F2', oculos: true },
  p9: { fundo: ['#3B3B4F', '#18181f'], pele: '#F1C7A0', cabelo: '#8C8C8C', estilo: 'curto', roupa: '#2A6B45', barba: true },
  p10: { fundo: ['#7A1D4E', '#3d0e27'], pele: '#7A4B2E', cabelo: '#0F0C0A', estilo: 'longo', roupa: '#E8C97A' },
  p11: { fundo: ['#1F6F6B', '#0f3735'], pele: '#E2A97E', cabelo: '#5A2E1A', estilo: 'cacheado', roupa: '#F2F2F2' },
  p12: { fundo: ['#B03A2E', '#581d17'], pele: '#FAD9C1', cabelo: '#7A2E1A', estilo: 'bob', roupa: '#1D4E7A', oculos: true },
  k1: { fundo: ['#2B7FA8', '#154a63'], pele: '#F5D3B5', cabelo: '#5A3A22', estilo: 'curto', roupa: '#E8C97A', crianca: true },
  k2: { fundo: ['#A03A74', '#5a1f41'], pele: '#8D5A3C', cabelo: '#15110E', estilo: 'coque', roupa: '#F2F2F2', crianca: true },
  k3: { fundo: ['#2A6B45', '#154126'], pele: '#E9B98E', cabelo: '#C98A2B', estilo: 'longo', roupa: '#B5601E', crianca: true },
  m1: { fundo: ['#1D4E7A', '#0b2540'], pele: '#5B3A24', cabelo: '#0F0C0A', estilo: 'baixo', roupa: '#E8C97A' },
  m2: { fundo: ['#8B2A2A', '#431010'], pele: '#7A4B2E', cabelo: '#0F0C0A', estilo: 'baixo', roupa: '#F2F2F2', barba: true },
  m3: { fundo: ['#2A6B45', '#123320'], pele: '#4A2E1B', cabelo: '#0A0807', estilo: 'careca', roupa: '#1D4E7A', barba: true },
  m4: { fundo: ['#5B3A8C', '#2a1745'], pele: '#6B4228', cabelo: '#0F0C0A', estilo: 'afro', roupa: '#2E6FA3', oculos: true },
  m5: { fundo: ['#B5601E', '#5a2d0a'], pele: '#8D5A3C', cabelo: '#15110E', estilo: 'topete', roupa: '#222222' },
  m6: { fundo: ['#3B3B4F', '#16161e'], pele: '#5B3A24', cabelo: '#9A9A9A', estilo: 'baixo', roupa: '#8B2A2A', barba: true },
  m7: { fundo: ['#1F6F6B', '#0d3432'], pele: '#F1C7A0', cabelo: '#2B1B14', estilo: 'baixo', roupa: '#E8C97A' },
  m8: { fundo: ['#8A6D1F', '#3f3209'], pele: '#C68A5E', cabelo: '#1A1A1A', estilo: 'curto', roupa: '#2A6B45', oculos: true },
  k5: { fundo: ['#1D4E7A', '#0d2a47'], pele: '#5B3A24', cabelo: '#0F0C0A', estilo: 'baixo', roupa: '#E8C97A', crianca: true },
  k6: { fundo: ['#8B2A2A', '#431010'], pele: '#7A4B2E', cabelo: '#0F0C0A', estilo: 'afro', roupa: '#2A6B45', crianca: true },
  k7: { fundo: ['#2A6B45', '#123320'], pele: '#4A2E1B', cabelo: '#0A0807', estilo: 'baixo', roupa: '#B5601E', crianca: true },
  k8: { fundo: ['#5B3A8C', '#2a1745'], pele: '#F1C7A0', cabelo: '#3B2A1E', estilo: 'curto', roupa: '#2B7FA8', crianca: true },
  k4: { fundo: ['#B5601E', '#6b3a12'], pele: '#6B4228', cabelo: '#0F0C0A', estilo: 'afro', roupa: '#2B7FA8', crianca: true }
};

// perfis criados antes (azul, dourado...) continuam funcionando
const LEGADO: Record<string, string> = {
  azul: 'p1', dourado: 'p8', vermelho: 'p2', verde: 'p4', roxo: 'p3', laranja: 'p5', rosa: 'p6', kids: 'k1'
};

export const CHAVES_AVATAR = Object.keys(AVATARES_HUMANOS);

function Cab({ d, tras }: { d: Def; tras: boolean }) {
  const c = d.cabelo;
  const cy = d.crianca ? 50 : 46;
  switch (d.estilo) {
    case 'longo':
      return tras ? <path d="M29 46 Q27 20 50 20 Q73 20 71 46 L74 86 L26 86 Z" fill={c} /> : (
        <path d="M31 46 Q31 26 50 26 Q69 26 69 46 Q63 34 50 34 Q37 34 31 46 Z" fill={c} />
      );
    case 'bob':
      return tras ? <path d="M30 46 Q28 20 50 20 Q72 20 70 46 L70 66 Q64 70 60 62 L40 62 Q36 70 30 66 Z" fill={c} /> : (
        <path d="M31 44 Q33 26 50 26 Q67 26 69 44 Q58 32 42 36 Q36 38 31 44 Z" fill={c} />
      );
    case 'afro':
      return tras ? <ellipse cx="50" cy={cy - 8} rx="28" ry="26" fill={c} /> : (
        <path d="M32 44 Q32 30 50 30 Q68 30 68 44 Q60 36 50 36 Q40 36 32 44 Z" fill={c} />
      );
    case 'cacheado':
      return tras ? null : (
        <g fill={c}>
          {[[34, 34], [42, 27], [50, 25], [58, 27], [66, 34], [31, 43], [69, 43], [38, 31], [62, 31]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="8" />
          ))}
        </g>
      );
    case 'coque':
      return tras ? <circle cx="50" cy="16" r="9" fill={c} /> : (
        <path d="M32 44 Q32 25 50 25 Q68 25 68 44 Q62 33 50 33 Q38 33 32 44 Z" fill={c} />
      );
    case 'topete':
      return tras ? null : (
        <path d="M31 46 Q27 22 52 22 Q72 24 69 46 Q66 34 56 32 Q44 36 31 46 Z" fill={c} />
      );
    case 'baixo': // cabelo bem curto (corte baixo)
      return tras ? null : (
        <path d={`M32 ${cy - 1} Q31 ${cy - 21} 50 ${cy - 21} Q69 ${cy - 21} 68 ${cy - 1} Q64 ${cy - 11} 50 ${cy - 12} Q36 ${cy - 11} 32 ${cy - 1} Z`} fill={c} />
      );
    case 'careca':
      return null;
    default:
      return tras ? null : (
        <path d="M32 45 Q30 24 50 24 Q70 24 68 45 Q64 34 50 33 Q36 34 32 45 Z" fill={c} />
      );
  }
}

export function AvatarHumano({ chave, tamanho = 112, className = '' }: { chave: string; tamanho?: number; className?: string }) {
  const k = AVATARES_HUMANOS[chave] ? chave : LEGADO[chave] || 'p1';
  const d = AVATARES_HUMANOS[k];
  const id = `av-${k}`;
  const cy = d.crianca ? 50 : 46;
  const rx = d.crianca ? 19 : 17;
  const ry = d.crianca ? 18 : 20;
  const olhoY = cy + 1;
  return (
    <svg
      viewBox="0 0 100 100"
      width={tamanho}
      height={tamanho}
      className={`rounded-md shrink-0 ${className}`}
      role="img"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={d.fundo[0]} />
          <stop offset="1" stopColor={d.fundo[1]} />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#${id})`} />
      <Cab d={d} tras />
      <path d="M12 100 Q12 76 50 74 Q88 76 88 100 Z" fill={d.roupa} />
      <rect x="44" y="58" width="12" height="18" rx="4" fill={d.pele} />
      <rect x="44" y="64" width="12" height="6" fill="rgba(0,0,0,0.12)" />
      <circle cx={50 - rx} cy={cy + 2} r="3.2" fill={d.pele} />
      <circle cx={50 + rx} cy={cy + 2} r="3.2" fill={d.pele} />
      <ellipse cx="50" cy={cy} rx={rx} ry={ry} fill={d.pele} />
      {d.barba && <path d={`M${50 - rx} ${cy + 4} Q${50 - rx} ${cy + 26} 50 ${cy + 27} Q${50 + rx} ${cy + 26} ${50 + rx} ${cy + 4} Q60 ${cy + 15} 50 ${cy + 15} Q40 ${cy + 15} ${50 - rx} ${cy + 4} Z`} fill={d.cabelo} />}
      <Cab d={d} tras={false} />
      <path d={`M${41} ${olhoY - 5.5} L${46} ${olhoY - 6}`} stroke={d.cabelo} strokeWidth="1.4" strokeLinecap="round" />
      <path d={`M${54} ${olhoY - 6} L${59} ${olhoY - 5.5}`} stroke={d.cabelo} strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="43.5" cy={olhoY} r={d.crianca ? 2.2 : 1.8} fill="#1b1b1b" />
      <circle cx="56.5" cy={olhoY} r={d.crianca ? 2.2 : 1.8} fill="#1b1b1b" />
      <path d={`M50 ${olhoY + 2} Q48 ${olhoY + 7} 51 ${olhoY + 7.5}`} stroke="rgba(0,0,0,0.25)" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <path d={`M43.5 ${olhoY + 11} Q50 ${olhoY + 16} 56.5 ${olhoY + 11}`} stroke="#7a2e2e" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      {d.crianca && (
        <>
          <circle cx="39" cy={olhoY + 8} r="3" fill="rgba(230,90,90,0.28)" />
          <circle cx="61" cy={olhoY + 8} r="3" fill="rgba(230,90,90,0.28)" />
        </>
      )}
      {d.oculos && (
        <g stroke="#111" strokeWidth="1.5" fill="rgba(255,255,255,0.12)">
          <circle cx="43.5" cy={olhoY} r="5.5" />
          <circle cx="56.5" cy={olhoY} r="5.5" />
          <path d={`M49 ${olhoY} L51 ${olhoY}`} fill="none" />
        </g>
      )}
    </svg>
  );
}
