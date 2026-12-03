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
    expect(HOME_BANNERS.length).toBeLessThanOrEqual(5);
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

  it('las fotos son WebP locales de hasta 20 KB, con alt', () => {
    for (const banner of HOME_BANNERS) {
      expect(banner.imageAlt.trim()).not.toBe('');
      if (!banner.image) continue;
      expect(banner.image).toMatch(/\.webp$/);
      const file = `src/assets/banners/${basename(banner.image)}`;
      expect(statSync(file).size).toBeLessThanOrEqual(20 * 1024);
      const bytes = readFileSync(file);
      expect(bytes.toString('ascii', 0, 4)).toBe('RIFF');
      expect(bytes.toString('ascii', 8, 12)).toBe('WEBP');
      expect(banner.jumpseller_id).toBeGreaterThan(0);
    }
  });
});
