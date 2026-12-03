import { useId, type ReactNode } from 'react';
import { FIGURE_LABELS, type GuideFigureId } from '@/data/guides/figures';

const primary = 'hsl(var(--primary))';
const muted = 'hsl(var(--muted))';
const foreground = 'hsl(var(--foreground))';

function Lamp({ x, y }: { x: number; y: number }) {
  return <g transform={`translate(${x} ${y})`} fill={primary}><path d="M-14 6 L-8 -6 H8 L14 6Z" /><path d="M0 -7V-16" stroke={primary} strokeWidth="2" /></g>;
}

/** Unidades, distancias y colores; nunca resume requisitos normativos. */
export default function GuideFigure({ figure, alt }: { figure: GuideFigureId; alt: string }) {
  const id = useId(); // ids estables entre SSR e hidratación; sin colisiones entre figuras
  const labels = FIGURE_LABELS[figure];
  let drawing: ReactNode;
  let height = 280;
  switch (figure) {
    case 'lux-lumenes-watts':
      drawing = <>
        <path d="M55 61H95Q115 61 115 80V100H170" fill="none" stroke={foreground} strokeWidth="2" />
        <rect x="29" y="41" width="28" height="40" rx="6" fill={muted} stroke={foreground} />
        <path d="M38 52V62M48 52V62" stroke={foreground} strokeWidth="3" />
        <Lamp x={200} y={98} />
        <path d="M188 110L100 230H300L212 110" fill={primary} fillOpacity=".08" />
        <path d="M200 120V208M165 139L130 208M235 139L270 208" stroke={primary} strokeWidth="2" strokeDasharray="5 5" />
        <path d="M100 230H300L320 250H80Z" fill={muted} stroke={primary} />
        <text x="24" y="23">{labels[4]}</text><text x="72" y="57" fontSize="13">{labels[5]}</text>
        <text x="228" y="95">{labels[0]}</text><text x="228" y="116" fontSize="13">{labels[1]}</text>
        <text x="200" y="219" textAnchor="middle">{labels[2]}</text>
        <text x="200" y="274" textAnchor="middle" fontSize="14">{labels[3]}</text>
      </>;
      break;
    case 'bodega-corte':
      height = 320;
      drawing = <>
        <path d="M30 262V80L200 28L370 80V262Z" fill={muted} stroke={foreground} strokeWidth="2" />
        <path d="M37 246H363" stroke={primary} strokeDasharray="6 5" />
        <Lamp x={90} y={100} /><Lamp x={309} y={100} />
        <path d="M90 110L40 246H140Z M309 110L259 246H359Z" fill={primary} fillOpacity=".07" />
        <path d="M70 100V262M64 100H76M64 262H76 M218 100V246M212 100H224M212 246H224" stroke={primary} strokeWidth="2" />
        <text x="200" y="19" textAnchor="middle" fontSize="15">{labels[0]}</text>
        <text x="227" y="182">{labels[2]}</text>
        <text x="200" y="287" textAnchor="middle" fontSize="15">{labels[1]}</text>
        <text x="200" y="314" textAnchor="middle" fontSize="14">{labels[3]}</text>
        <path d="M90 70H309M90 65V75M309 65V75" stroke={primary} strokeWidth="2" />
      </>;
      break;
    case 'malla-medicion':
      height = 300;
      drawing = <>
        <rect x="80" y="10" width="240" height="240" rx="2" fill={muted} stroke={primary} strokeWidth="2" />
        {[1, 2, 3].map(i => <path key={i} d={`M${80 + i * 60} 10V250M80 ${10 + i * 60}H320`} stroke={foreground} strokeOpacity=".3" />)}
        {Array.from({ length: 16 }, (_, i) => <circle key={i} cx={110 + (i % 4) * 60} cy={40 + Math.floor(i / 4) * 60} r="5" fill={primary} />)}
        <text x="200" y="286" textAnchor="middle">{labels[0]}</text>
      </>;
      break;
    case 'bodega-planta':
      height = 340;
      drawing = <>
        <text x="200" y="20" textAnchor="middle">{labels[5]}</text>
        <rect x="60" y="70" width="300" height="200" fill={muted} stroke={foreground} strokeWidth="2" />
        <path d="M60 50H360M60 44V56M360 44V56M40 70V270M34 70H46M34 270H46" stroke={primary} />
        <text x="210" y="43" textAnchor="middle">{labels[0]}</text>
        <text x="25" y="170" textAnchor="middle" transform="rotate(-90 25 170)">{labels[1]}</text>
        {[0, 1].flatMap(row => [0, 1, 2].map(col => <circle key={`${row}-${col}`} cx={110 + col * 100} cy={120 + row * 100} r="10" fill={primary} />))}
        <path d="M60 170H210M60 165V175M110 165V175M210 165V175M260 120V220M255 120H265M255 220H265" stroke={primary} />
        <text x="85" y="158" textAnchor="middle" fontSize="14">{labels[3]}</text>
        <text x="160" y="158" textAnchor="middle" fontSize="14">{labels[2]}</text>
        <text x="269" y="176" fontSize="14">{labels[2]}</text>
        <path d="M310 242H360M310 237V247M360 237V247" stroke={primary} />
        <text x="335" y="262" textAnchor="middle" fontSize="14">{labels[3]}</text>
        <text x="210" y="307" textAnchor="middle">{labels[4]}</text>
      </>;
      break;
    case 'temperatura-color': {
      height = 255;
      const colors = ['#e99a28', '#f1b453', '#f6cd8b', '#f7dbae', '#f2eee6', '#e3efff'];
      const kelvin = [1600, 2200, 2700, 3000, 4000, 5000];
      drawing = <>
        <defs><linearGradient id={id}>{colors.map((color, i) => <stop key={color} offset={`${(kelvin[i] - 1600) / 34}%`} stopColor={color} />)}</linearGradient></defs>
        <rect x="20" y="24" width="360" height="38" rx="8" fill={`url(#${id})`} stroke={foreground} strokeOpacity=".3" />
        {kelvin.map(k => <path key={k} d={`M${20 + (k - 1600) / 3400 * 360} 66v10`} stroke={foreground} />)}
        {labels.map((label, i) => <g key={label} transform={`translate(${24 + (i % 2) * 192} ${110 + Math.floor(i / 2) * 58})`}>
          <circle r="7" cy="-5" fill={colors[i]} stroke={foreground} strokeOpacity=".3" />
          <text x="15" fontSize="15">{label}</text>
        </g>)}
      </>;
      break;
    }
    case 'espectro-visible': {
      height = 210;
      const boundary = 24 + (499 - 380) / (780 - 380) * 352;
      drawing = <>
        <defs><linearGradient id={id}>{['#7139a8', '#355acb', '#3099ba', '#51a852', '#e8ce49', '#e27f38', '#be3c42'].map((color, i) => <stop key={color} offset={`${i / 6 * 100}%`} stopColor={color} />)}</linearGradient></defs>
        <text x="200" y="24" textAnchor="middle">{labels[0]}</text>
        <rect x="24" y="66" width="352" height="52" rx="6" fill={`url(#${id})`} />
        <path d={`M24 60V46H${boundary}V60M${boundary} 65V145`} fill="none" stroke={primary} strokeWidth="2" strokeDasharray="4 3" />
        <text x="24" y="144" fontSize="14">{labels[2]}</text>
        <text x={boundary} y="164" textAnchor="middle" fontSize="14">{labels[3]}</text>
        <text x="376" y="144" textAnchor="end" fontSize="14">{labels[4]}</text>
        <text x="200" y="199" textAnchor="middle">{labels[1]}</text>
      </>;
      break;
    }
  }
  return <svg role="img" aria-label={alt} viewBox={`0 0 400 ${height}`} className="mx-auto block h-auto w-full max-w-lg" fill={foreground} fontSize="16" fontFamily="inherit">{drawing}</svg>;
}
