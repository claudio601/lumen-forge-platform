import { readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findRuleBreaking } from '../../scripts/jumpseller/descriptions';
import { KNOWN_PHRASES } from '../../scripts/known-phrases';
import { retiredIn } from '@/test/retired';
import { isSyncBot } from '@/test/syncBot';
import { prerenderedRoutes, STATIC_ROUTES, indexableGuideRoutes } from '@/lib/seo/routes';
import { HOME_BANNERS, BANNER_INTERVAL_MS, HOME_BANNERS_ROTATE } from './homeBanners';

const words = (text: string) => text.trim().split(/\s+/).length;
const unapproved = (text: string): string | null => {
  // Quita solo cada coincidencia aprobada. Una segunda infracción sigue fallando.
  let remaining = text;
  let violation = findRuleBreaking(remaining);
  while (violation) {
    if (!KNOWN_PHRASES.some(k => k.routes.includes('/') && k.phrase.test(violation!))) return violation;
    remaining = remaining.replace(violation, '');
    violation = findRuleBreaking(remaining);
  }
  return null;
};

describe('Datos de los banners de portada', () => {
  it('tiene entre tres y cinco ids únicos y cabe en el intervalo de lectura', () => {
    expect(HOME_BANNERS.length).toBeGreaterThanOrEqual(3);
    expect(HOME_BANNERS.length + 1).toBeLessThanOrEqual(5); // Incluye la portada inicial.
    expect(new Set(HOME_BANNERS.map(b => b.id)).size).toBe(HOME_BANNERS.length);
    expect(BANNER_INTERVAL_MS).toBe(8000);
    expect(HOME_BANNERS_ROTATE).toBe(true);
    for (const banner of HOME_BANNERS) {
      expect(words(banner.title)).toBeLessThanOrEqual(8);
      expect(words(`${banner.title} ${banner.text} ${banner.cta.label}`), banner.id).toBeLessThanOrEqual(BANNER_INTERVAL_MS / 1000 * 3);
    }
  });

  it('pasa las reglas de contenido en cada texto, incluido el alt', () => {
    for (const banner of HOME_BANNERS) {
      for (const text of [banner.title, banner.text, banner.cta.label, banner.imageAlt]) {
        expect(retiredIn(text), text).toEqual([]);
        expect(unapproved(text), text).toBeNull();
        expect(text).not.toMatch(/sin costo|sin cargo|liberado|D\.S\. N°1\/2022|DS1|certific|\$/i);
      }
    }
    expect(unapproved('Entrega en 48 horas. Stock disponible.')).toBe('Stock');
    expect(unapproved('Entrega en 48 horas. Desde $1.000')).toBe('$1.000');
    expect(unapproved('Despacho en 24 horas.')).not.toBeNull();
  });

  it('todos los destinos se prerenderizan (las fichas pueden cambiar en la sincronización)', () => {
    for (const banner of HOME_BANNERS) {
      if (banner.cta.to.startsWith('/producto/') && isSyncBot) {
        if (!prerenderedRoutes().includes(banner.cta.to)) console.warn(`Banner ${banner.id}: ficha despublicada ${banner.cta.to}`);
      } else {
        expect(prerenderedRoutes(), banner.id).toContain(banner.cta.to);
      }
      if (banner.cta.to.startsWith('/guias/')) expect(indexableGuideRoutes()).toContain(banner.cta.to);
      if (!banner.cta.to.startsWith('/producto/') && !banner.cta.to.startsWith('/guias/')) expect(STATIC_ROUTES).toContain(banner.cta.to);
    }
  });

  it('las tres versiones son WebP locales dentro del presupuesto, con alt', () => {
    for (const banner of HOME_BANNERS) {
      expect(banner.imageAlt.trim()).not.toBe('');
      for (const [image, limit] of [[banner.image, 60000], [banner.image1280, 60000], [banner.imageMobile, 25000]] as const) {
        expect(image).toMatch(/\.webp$/);
        const file = `src/assets/banners/${basename(image)}`;
        expect(statSync(file).size, file).toBeLessThanOrEqual(limit);
        const bytes = readFileSync(file);
        expect(bytes.toString('ascii', 0, 4)).toBe('RIFF');
        expect(bytes.toString('ascii', 8, 12)).toBe('WEBP');
      }
      if (['fichas-tecnicas', 'lux-bodega'].includes(banner.id)) expect(banner.jumpseller_id).toBeGreaterThan(0);
    }
  });
});

it('conserva palabra por palabra los cuatro mensajes aprobados', () => {
  expect(HOME_BANNERS.map(({ title, text, cta }) => [title, text, cta.label, cta.to])).toEqual([
    ['Información técnica a tu alcance', 'Descarga las fichas técnicas disponibles en PDF, listas para incorporar a tus proyectos.', 'Ver un ejemplo', '/producto/foco-led-a-riel-monofasico-negro-40w'],
    ['Estudio Lumínico DIALux', 'Informe técnico con verificación normativa. Entrega en 48 horas desde los antecedentes completos y el pago acreditado.', 'Conocer servicio', '/estudio-luminico'],
    ['Cotiza y adjunta tus planos', 'Bases de licitación, fichas técnicas, planos o planillas. Te respondemos por correo el mismo día hábil.', 'Solicitar propuesta técnica', '/cotizador'],
    ['¿Cuántos lux necesita una bodega?', 'El D.S. N°594 fija 150 lux como mínimo de la iluminación promedio en pasillos y bodegas.', 'Leer la guía', '/guias/cuantos-lux-necesita-una-bodega'],
  ]);
});
