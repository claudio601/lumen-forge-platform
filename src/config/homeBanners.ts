import focoRiel from '@/assets/banners/fichas-tecnicas-2000.webp';
import focoRiel1280 from '@/assets/banners/fichas-tecnicas-1280.webp';
import focoRielMobile from '@/assets/banners/fichas-tecnicas-movil.webp';
import dialux from '@/assets/banners/estudio-dialux-2000.webp';
import dialux1280 from '@/assets/banners/estudio-dialux-1280.webp';
import dialuxMobile from '@/assets/banners/estudio-dialux-movil.webp';
import panelRetraido from '@/assets/banners/cotizar-planos-2000.webp';
import panelRetraido1280 from '@/assets/banners/cotizar-planos-1280.webp';
import panelRetraidoMobile from '@/assets/banners/cotizar-planos-movil.webp';
import campana from '@/assets/banners/lux-bodega-2000.webp';
import campana1280 from '@/assets/banners/lux-bodega-1280.webp';
import campanaMobile from '@/assets/banners/lux-bodega-movil.webp';

export const BANNER_INTERVAL_MS = 8000;
export const HOME_BANNERS_ROTATE = true;

export interface HomeBanner {
  id: string;
  title: string;
  text: string;
  cta: { label: string; to: string };
  image: string;
  image1280: string;
  imageMobile: string;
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
    image1280: focoRiel1280,
    imageMobile: focoRielMobile,
    imageAlt: 'Foco LED a riel negro 40W sobre una hoja técnica estilizada',
    jumpseller_id: 4123096,
  },
  {
    id: 'estudio-dialux',
    title: 'Estudio Lumínico DIALux',
    text: 'Informe técnico con verificación normativa. Entrega en 48 horas desde los antecedentes completos y el pago acreditado.',
    cta: { label: 'Conocer servicio', to: '/estudio-luminico' },
    image: dialux,
    image1280: dialux1280,
    imageMobile: dialuxMobile,
    imageAlt: 'Planta ilustrativa con curvas de igual iluminación y puntos de luminarias',
  },
  {
    id: 'cotizar-planos',
    title: 'Cotiza y adjunta tus planos',
    text: 'Bases de licitación, fichas técnicas, planos o planillas. Te respondemos por correo el mismo día hábil.',
    cta: { label: 'Solicitar propuesta técnica', to: '/cotizador' },
    image: panelRetraido,
    image1280: panelRetraido1280,
    imageMobile: panelRetraidoMobile,
    imageAlt: 'Planos técnicos estilizados con líneas de planta, sin texto ni cifras',
  },
  {
    id: 'lux-bodega',
    title: '¿Cuántos lux necesita una bodega?',
    text: 'El D.S. N°594 fija 150 lux como mínimo de la iluminación promedio en pasillos y bodegas.',
    cta: { label: 'Leer la guía', to: '/guias/cuantos-lux-necesita-una-bodega' },
    image: campana,
    image1280: campana1280,
    imageMobile: campanaMobile,
    imageAlt: 'Campana LED UFO NF7 con un cono de luz ilustrado sobre un plano de piso',
    jumpseller_id: 33610052,
  },
];
