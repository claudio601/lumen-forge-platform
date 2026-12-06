import solar from '@/assets/banners/solar-residencial-2000.webp';
import solar1280 from '@/assets/banners/solar-residencial-1280.webp';
import solarMobile from '@/assets/banners/solar-residencial-movil.webp';
import vial from '@/assets/banners/alumbrado-publico-2000.webp';
import vial1280 from '@/assets/banners/alumbrado-publico-1280.webp';
import vialMobile from '@/assets/banners/alumbrado-publico-movil.webp';
import apex from '@/assets/banners/antiexplosiva-2000.webp';
import apex1280 from '@/assets/banners/antiexplosiva-1280.webp';
import apexMobile from '@/assets/banners/antiexplosiva-movil.webp';
import estadio from '@/assets/banners/proyectores-estadio-2000.webp';
import estadio1280 from '@/assets/banners/proyectores-estadio-1280.webp';
import estadioMobile from '@/assets/banners/proyectores-estadio-movil.webp';
import dialux from '@/assets/banners/estudio-dialux-2000.webp';
import dialux1280 from '@/assets/banners/estudio-dialux-1280.webp';
import dialuxMobile from '@/assets/banners/estudio-dialux-movil.webp';

/** Cuánto se queda cada lámina al rotar (dueño, 05-12-2026): la portada 8 s, las demás 6 s. */
export const COVER_INTERVAL_MS = 8000;
export const BANNER_INTERVAL_MS = 6000;
export const HOME_BANNERS_ROTATE = true;

/** Ícono de cada dato bajo los botones (HomeBanners.tsx los traduce a lucide). */
export type BannerHighlightIcon = 'shield' | 'cpu' | 'clock' | 'file' | 'check' | 'sun';

export interface HomeBanner {
  id: string;
  /** Recuadro sobre el título, como «Catálogo técnico · Asesoría especializada» en la portada. */
  eyebrow: string;
  title: string;
  /** Final del título que va con el degradado de la marca, como en la portada. */
  titleAccent: string;
  text: string;
  cta: { label: string; to: string };
  /** Dos datos con ícono bajo los botones, como la garantía y el despacho en la portada. */
  highlights: readonly [{ icon: BannerHighlightIcon; text: string }, { icon: BannerHighlightIcon; text: string }];
  /** Escritorio (2000 y 1280 px), en las láminas de producto: la escena completa detrás del texto,
   *  sin un bloque azul pintado en la foto, y el producto encendido a la derecha. El velo de
   *  HomeBanners.css la oscurece bajo el texto y termina antes del producto (estilo aprobado por el
   *  dueño, 05-12-2026). Las genera generar_fotos.py, fuera del repo. */
  image: string;
  image1280: string;
  imageMobile: string;
  imageAlt: string;
  /** Tramo horizontal del producto en la foto de escritorio, como fracción de su ancho (0 a 1),
   *  medido sobre la foto de 2000 px de borde a borde de lo que se ve del producto (cabezal, panel,
   *  poste, campana o plano). Entre 768 y 1365 px de ancho la foto cubre la lámina y el encuadre deja
   *  `right` cerca del borde derecho de la lámina (HomeBanners.css, --product-right); `left` lo usa la
   *  prueba que comprueba que el producto nunca queda bajo el bloque de texto. */
  product: { left: number; right: number };
  /** Ilustración (DIALux), no foto: sin piso que recortar, en escritorio ancho va centrada en alto
   *  y no anclada arriba como las fotos de producto; entre 768 y 1365 px va entera (HomeBanners.css). */
  illustration?: true;
  jumpseller_id?: number;
}

export const HOME_BANNERS: readonly HomeBanner[] = [
  {
    id: 'solar-residencial',
    eyebrow: 'Alumbrado solar · Sin red eléctrica',
    title: 'Alumbrado solar para calles y condominios',
    titleAccent: 'calles y condominios',
    text: 'Panel, batería y fotocelda en un solo equipo, sin zanjas ni tendido de cables.',
    cta: { label: 'Ver la luminaria', to: '/producto/alumbrado-publico-led-solar-flyhawk-40-80w' },
    highlights: [{ icon: 'shield', text: 'IP66 e IK10' }, { icon: 'check', text: 'Garantía de 3 años' }],
    image: solar,
    image1280: solar1280,
    imageMobile: solarMobile,
    imageAlt: 'Luminaria LED solar blanca con panel solar sobre el poste, encendida con luz cálida en una calle residencial al atardecer, con la cordillera nevada al fondo',
    product: { left: 0.68, right: 0.94 },
    jumpseller_id: 11521285,
  },
  {
    id: 'alumbrado-publico',
    eyebrow: 'Alumbrado público · Línea BESTLED',
    title: 'Alumbrado público para calles y avenidas',
    titleAccent: 'calles y avenidas',
    text: 'BESTLED de 40 a 250W, IP66 e IK08, con versiones de 2200K y 2700K.',
    cta: { label: 'Ver alumbrado público', to: '/catalogo/alumbrado-publico' },
    highlights: [{ icon: 'cpu', text: 'Driver Mean Well' }, { icon: 'check', text: 'Garantía de 5 años' }],
    image: vial,
    image1280: vial1280,
    imageMobile: vialMobile,
    imageAlt: 'Luminaria LED de alumbrado público gris encendida sobre un poste, en una calle con neblina de noche',
    product: { left: 0.50, right: 0.86 },
  },
  {
    id: 'antiexplosiva',
    eyebrow: 'Industria · Áreas clasificadas',
    title: 'Campana LED a prueba de explosión',
    titleAccent: 'a prueba de explosión',
    text: '300W, 44.992 lm, IP66 e IK10. Para áreas clasificadas como Zona 2 (gas).',
    cta: { label: 'Ver la campana', to: '/producto/campana-led-ufo-a-prueba-de-explosion-300w' },
    highlights: [{ icon: 'cpu', text: 'Driver Mean Well' }, { icon: 'check', text: 'Garantía de 5 años' }],
    image: apex,
    image1280: apex1280,
    imageMobile: apexMobile,
    imageAlt: 'Campana LED UFO amarilla a prueba de explosión, encendida y colgada de una cadena bajo una viga de acero en una planta industrial',
    product: { left: 0.59, right: 0.87 },
    jumpseller_id: 37404730,
  },
  {
    id: 'proyectores-estadio',
    eyebrow: 'Recintos deportivos · Alta potencia',
    title: 'Proyector LED de estadio modular',
    titleAccent: 'de estadio modular',
    text: '34.000 lm con 200W, IP66 e IK10. Para estadios y gimnasios.',
    cta: { label: 'Ver el proyector', to: '/producto/proyector-led-de-estadio-modular-200w-ip66-ik10' },
    highlights: [{ icon: 'clock', text: 'Vida útil de 100.000 horas' }, { icon: 'check', text: 'Garantía de 5 años' }],
    image: estadio,
    image1280: estadio1280,
    imageMobile: estadioMobile,
    imageAlt: 'Proyector LED de dos módulos con visera, montado en un poste, encendido bajo un cielo de atardecer',
    product: { left: 0.53, right: 0.86 },
    jumpseller_id: 24663380,
  },
  {
    id: 'estudio-dialux',
    eyebrow: 'Ingeniería de iluminación',
    title: 'Estudio Lumínico DIALux',
    titleAccent: 'DIALux',
    text: 'Informe técnico con verificación normativa. Entrega en 48 horas desde los antecedentes completos y el pago acreditado.',
    cta: { label: 'Conocer servicio', to: '/estudio-luminico' },
    highlights: [{ icon: 'file', text: 'Informe PDF con renders 3D' }, { icon: 'check', text: 'Incluye una revisión' }],
    image: dialux,
    image1280: dialux1280,
    imageMobile: dialuxMobile,
    imageAlt: 'Planta ilustrativa con curvas de igual iluminación y puntos de luminarias',
    product: { left: 0.53, right: 0.94 },
    illustration: true,
  },
];
