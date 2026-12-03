// Rótulos editoriales centralizados: también los revisan las reglas de guides.test.ts.
import { KELVIN_TONE } from './ds1-block';

export const CALLOUT_LABELS = { dato: 'Dato clave', consejo: 'Consejo', importante: 'Importante' } as const;
export const SUMMARY_LABEL = 'En resumen';

export const FIGURE_LABELS = {
  'lux-lumenes-watts': ['Lúmenes', 'Luz emitida', 'Lux', 'Luz recibida en 1 m²', 'Watts', 'Potencia eléctrica'],
  'bodega-corte': ['Altura de montaje: 8 m', 'Plano de medición: 0,80 m', 'h = 7,2 m', 'Separación máxima: 1,5 × h ≈ 10,8 m'],
  'malla-medicion': ['k = 2 → (2 + 2)² = 16 puntos'],
  'bodega-planta': ['30 m', '20 m', '10 m', '5 m', '2 filas de 3 campanas NF3', 'Bodega limpia'],
  'temperatura-color': [1600, 2200, 2700, 3000, 4000, 5000].map(k => `${k}K · ${KELVIN_TONE[k]}`),
  'espectro-visible': ['Rango visible: 380–780 nm', 'Banda azul: 380–499 nm', '380', '499', '780 nm'],
} as const;

export type GuideFigureId = keyof typeof FIGURE_LABELS;
