import focoRiel from '@/assets/banners/foco-riel-40w.webp';
import panelRetraido from '@/assets/banners/panel-retraido-40w.webp';
import campana from '@/assets/banners/campana-nf7.webp';

export const BANNER_INTERVAL_MS = 8000;
export const HOME_BANNERS_ROTATE = true;

export interface HomeBanner {
  id: string;
  title: string;
  text: string;
  cta: { label: string; to: string };
  image: string | null; // null: planta DIALux dibujada en SVG, sin texto.
  imageAlt: string;
  jumpseller_id?: number;
}

export const HOME_BANNERS: readonly HomeBanner[] = [
  {
    id: 'fichas-tecnicas',
    title: 'Información técnica a tu alcance',
    text: 'Descarga las fichas técnicas disponibles en PDF, listas para incorporar a tus proyectos.',
    cta: { label: 'Ver un ejemplo', to: '/producto/foco-led-a-riel-monofasico-negro-40w' },
    image: focoRiel,
    imageAlt: 'Foco LED a riel monofásico negro 40W',
    jumpseller_id: 4123096,
  },
  {
    id: 'estudio-dialux',
    title: 'Estudio Lumínico DIALux',
    text: 'Informe técnico con verificación normativa. Entrega en 48 horas desde los antecedentes completos y el pago acreditado.',
    cta: { label: 'Conocer servicio', to: '/estudio-luminico' },
    image: null,
    imageAlt: 'Planta de un recinto con curvas de igual iluminación y tres luminarias',
  },
  {
    id: 'cotizar-planos',
    title: 'Cotiza y adjunta tus planos',
    text: 'Bases de licitación, fichas técnicas, planos o planillas. Te respondemos por correo el mismo día hábil.',
    cta: { label: 'Solicitar propuesta técnica', to: '/cotizador' },
    image: panelRetraido,
    imageAlt: 'Panel LED retraído opal 40W IP40',
    jumpseller_id: 3481496,
  },
  {
    id: 'lux-bodega',
    title: '¿Cuántos lux necesita una bodega?',
    text: 'El D.S. N°594 fija 150 lux como mínimo de la iluminación promedio en pasillos y bodegas.',
    cta: { label: 'Leer la guía', to: '/guias/cuantos-lux-necesita-una-bodega' },
    image: campana,
    imageAlt: 'Campana LED UFO NF7 200W',
    jumpseller_id: 33610052,
  },
];
