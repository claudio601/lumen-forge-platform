import { readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findRuleBreaking } from '../../scripts/jumpseller/descriptions';
import { KNOWN_PHRASES } from '../../scripts/known-phrases';
import { retiredIn } from '@/test/retired';
import { isSyncBot } from '@/test/syncBot';
import { prerenderedRoutes, STATIC_ROUTES, indexableGuideRoutes } from '@/lib/seo/routes';
import { HOME_BANNERS, BANNER_INTERVAL_MS, COVER_INTERVAL_MS, HOME_BANNERS_ROTATE } from './homeBanners';
import { products, type Product } from '@/data/products';
import { productDescriptions } from '@/data/catalog/descriptions.generated';
import { editorialOverlay } from '@/data/catalog/overlay/editorial';

const words = (text: string) => text.trim().split(/\s+/).length;
const unapproved = (text: string): string | null => {
  // Quita solo cada coincidencia aprobada. Una segunda infracción sigue fallando.
  let remaining = text.replace(/\s+/g, ' ');
  let violation = findRuleBreaking(remaining);
  while (violation) {
    if (!KNOWN_PHRASES.some(k => k.routes.includes('/') && k.phrase.test(violation!))) return violation;
    const next = remaining.replace(violation, '');
    if (next === remaining) return violation; // nunca un ciclo sin avance
    remaining = next;
    violation = findRuleBreaking(remaining);
  }
  return null;
};

describe('Datos de los banners de portada', () => {
  it('tiene entre tres y cinco láminas propias (seis con la portada), ids únicos, y cabe en el intervalo de lectura', () => {
    expect(HOME_BANNERS.length).toBeGreaterThanOrEqual(3);
    expect(HOME_BANNERS.length + 1).toBeLessThanOrEqual(6); // Incluye la portada inicial (dueño, 04-12-2026: seis láminas).
    expect(new Set(HOME_BANNERS.map(b => b.id)).size).toBe(HOME_BANNERS.length);
    expect(COVER_INTERVAL_MS).toBe(8000); // dueño, 05-12-2026: la portada 8 s, las demás 6 s.
    expect(BANNER_INTERVAL_MS).toBe(6000);
    expect(HOME_BANNERS_ROTATE).toBe(true);
    for (const banner of HOME_BANNERS) {
      expect(words(banner.title)).toBeLessThanOrEqual(8);
      // Lectura en pantalla de unas 240 palabras por minuto (4 por segundo); el mouse encima la pausa.
      expect(words(`${banner.title} ${banner.text} ${banner.cta.label}`), banner.id).toBeLessThanOrEqual(BANNER_INTERVAL_MS / 1000 * 4);
    }
  });

  it('pasa las reglas de contenido en cada texto, incluido el alt', () => {
    for (const banner of HOME_BANNERS) {
      for (const text of [banner.eyebrow, banner.title, banner.text, banner.cta.label, ...banner.highlights.map(h => h.text), banner.imageAlt]) {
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
      if (!/^\/(producto|guias|catalogo)\//.test(banner.cta.to)) expect(STATIC_ROUTES).toContain(banner.cta.to);
    }
  });

  it('las tres versiones son WebP locales dentro del presupuesto, con alt', () => {
    for (const banner of HOME_BANNERS) {
      expect(banner.imageAlt.trim()).not.toBe('');
      // 2000 px: 100 KB desde la escena completa detrás del texto (05-12-2026): con el detalle de
      // una planta industrial no cabe en 60 KB sin perder nitidez. Se descarga después de la carga.
      for (const [image, limit] of [[banner.image, 100000], [banner.image1280, 60000], [banner.imageMobile, 25000]] as const) {
        expect(image).toMatch(/\.webp$/);
        const file = `src/assets/banners/${basename(image)}`;
        expect(statSync(file).size, file).toBeLessThanOrEqual(limit);
        const bytes = readFileSync(file);
        expect(bytes.toString('ascii', 0, 4)).toBe('RIFF');
        expect(bytes.toString('ascii', 8, 12)).toBe('WEBP');
      }
      if (banner.cta.to.startsWith('/producto/')) expect(banner.jumpseller_id, banner.id).toBeGreaterThan(0);
    }
  });
});

it('conserva palabra por palabra los mensajes aprobados por el dueño (04-12-2026)', () => {
  expect(HOME_BANNERS.map(({ title, text, cta }) => [title, text, cta.label, cta.to])).toEqual([
    ['Alumbrado solar para calles y condominios', 'Panel, batería y fotocelda en un solo equipo, sin zanjas ni tendido de cables.', 'Ver la luminaria', '/producto/alumbrado-publico-led-solar-flyhawk-40-80w'],
    ['Alumbrado público para calles y avenidas', 'BESTLED de 40 a 250W, IP66 e IK08, con versiones de 2200K y 2700K.', 'Ver alumbrado público', '/catalogo/alumbrado-publico'],
    ['Campana LED a prueba de explosión', '300W, 44.992 lm, IP66 e IK10. Para áreas clasificadas como Zona 2 (gas).', 'Ver la campana', '/producto/campana-led-ufo-a-prueba-de-explosion-300w'],
    ['Proyector LED de estadio modular', '34.000 lm con 200W, IP66 e IK10. Para estadios y gimnasios.', 'Ver el proyector', '/producto/proyector-led-de-estadio-modular-200w-ip66-ik10'],
    ['Estudio Lumínico DIALux', 'Informe técnico con verificación normativa. Entrega en 48 horas desde los antecedentes completos y el pago acreditado.', 'Conocer servicio', '/estudio-luminico'],
  ]);
});

it('cada lámina de producto lleva a la ficha vigente de su jumpseller_id', () => {
  for (const banner of HOME_BANNERS.filter(b => b.cta.to.startsWith('/producto/'))) {
    const product = products.find(p => p.jumpseller_id === banner.jumpseller_id);
    if (!product && isSyncBot) { console.warn(`Banner ${banner.id}: ${banner.jumpseller_id} no está publicado`); continue; }
    expect(product, banner.id).toBeDefined();
    expect(`/producto/${product!.id}`, banner.id).toBe(banner.cta.to);
  }
});

// Productos de los que sale cada cifra de una lámina: el de su jumpseller_id o, en la de
// categoría, la línea que nombra.
const sourcesOf = (banner: (typeof HOME_BANNERS)[number]): Product[] => banner.jumpseller_id
  ? products.filter(p => p.jumpseller_id === banner.jumpseller_id)
  : banner.id === 'alumbrado-publico'
    ? products.filter(p => p.categories.includes('alumbrado-publico') && /BESTLED/i.test(p.name))
    : [];
const flat = (text: string) => text.toLowerCase().replace(/\s+/g, ' ');
const factsOf = (product: Product) => flat([
  product.name,
  `${product.watts}W`,
  ...product.kelvins.map(k => `${k}K`),
  ...[...(product.variants ?? []), ...(product.singleVariant ? [product.singleVariant] : [])]
    .flatMap(v => v.options.map(o => `${o.name} ${o.value}`)),
  ...(['electricos', 'construccion', 'componentes'] as const).flatMap(group =>
    (productDescriptions[product.jumpseller_id]?.[group] ?? []).map(r => `${r.label} ${r.value}`)),
  JSON.stringify(editorialOverlay[product.jumpseller_id] ?? {}),
  (productDescriptions[product.jumpseller_id]?.text ?? '').replace(/<[^>]+>/g, ' '),
].join(' | '));
// Potencias, flujos, temperaturas de color, IP, IK y zonas Ex del texto de la lámina.
const FIGURE = /\b(?:\d{1,3}(?:\.\d{3})+|\d+)\s?(?:W|lm|K)\b|\bIP\d\d\b|\bIK\d\d\b|\bZona \d\b/gi;

it('el extractor de cifras toma potencias, flujos, temperaturas de color, IP, IK y zonas', () => {
  const figures = (text: string) => [...text.matchAll(FIGURE)].map(m => m[0]);
  expect(figures('BESTLED de 40 a 250W, IP66 e IK08, con versiones de 2200K y 2700K.')).toEqual(['250W', 'IP66', 'IK08', '2200K', '2700K']);
  expect(figures('300W, 44.992 lm, IP66 e IK10. Zona 2 (gas). 1600 lm')).toEqual(['300W', '44.992 lm', 'IP66', 'IK10', 'Zona 2', '1600 lm']);
});

it.skipIf(isSyncBot)('cada cifra de una lámina de producto está en los datos de Jumpseller de ese producto', () => {
  for (const banner of HOME_BANNERS.filter(b => b.id !== 'estudio-dialux')) {
    const sources = sourcesOf(banner);
    const figures = [...banner.text.matchAll(FIGURE)].map(m => flat(m[0]));
    if (!figures.length) continue;
    expect(sources.length, `${banner.id}: sin productos de origen`).toBeGreaterThan(0);
    const facts = sources.map(factsOf).join(' | ');
    for (const figure of figures) expect(facts, `${banner.id}: ${figure}`).toContain(figure);
    // Un rango «de 40 a 250W» es exactamente el de la línea.
    const range = banner.text.match(/de (\d+) a (\d+)W/);
    if (range) {
      const watts = sources.map(p => p.watts);
      expect([Math.min(...watts), Math.max(...watts)], banner.id).toEqual([Number(range[1]), Number(range[2])]);
    }
  }
});

it('cada lámina sigue el diseño de la portada: recuadro, título en dos tonos y dos datos cortos', () => {
  for (const banner of HOME_BANNERS) {
    expect(words(banner.eyebrow), banner.id).toBeLessThanOrEqual(6);
    expect(banner.titleAccent.trim(), banner.id).not.toBe('');
    expect(banner.title.endsWith(` ${banner.titleAccent}`), banner.id).toBe(true); // final del título, sin cortar palabras
    expect(banner.highlights).toHaveLength(2);
    for (const { text } of banner.highlights) expect(words(text), `${banner.id}: ${text}`).toBeLessThanOrEqual(6);
  }
});

it('conserva palabra por palabra los recuadros y datos propuestos para el diseño de la portada', () => {
  expect(HOME_BANNERS.map(({ eyebrow, titleAccent, highlights }) => [eyebrow, titleAccent, ...highlights.map(h => h.text)])).toEqual([
    ['Alumbrado solar · Sin red eléctrica', 'calles y condominios', 'IP66 e IK10', 'Garantía de 3 años'],
    ['Alumbrado público · Línea BESTLED', 'calles y avenidas', 'Driver Mean Well', 'Garantía de 5 años'],
    ['Industria · Áreas clasificadas', 'a prueba de explosión', 'Driver Mean Well', 'Garantía de 5 años'],
    ['Recintos deportivos · Alta potencia', 'de estadio modular', 'Vida útil de 100.000 horas', 'Garantía de 5 años'],
    ['Ingeniería de iluminación', 'DIALux', 'Informe PDF con renders 3D', 'Incluye una revisión'],
  ]);
});

it.skipIf(isSyncBot)('los datos bajo los botones de una lámina de producto están en Jumpseller, en cada producto de origen', () => {
  for (const banner of HOME_BANNERS.filter(b => b.id !== 'estudio-dialux')) {
    const sources = sourcesOf(banner);
    expect(sources.length, `${banner.id}: sin productos de origen`).toBeGreaterThan(0);
    for (const product of sources) {
      const facts = factsOf(product);
      for (const { text } of banner.highlights) {
        const where = `${banner.id} (${product.jumpseller_id}): ${text}`;
        for (const figure of text.matchAll(FIGURE)) expect(facts, where).toContain(flat(figure[0]));
        const warranty = text.match(/Garantía de (\d+) años/);
        if (warranty) expect(facts, where).toMatch(new RegExp(`garant[ií]a\\W{1,4}(?:de )?${warranty[1]} años|${warranty[1]} años de garant[ií]a`));
        if (/Mean Well/.test(text)) expect(facts, where).toMatch(/driver\W{1,4}mean well/);
        const life = text.match(/Vida útil de ([\d.]+) horas/);
        if (life) expect(facts, where).toMatch(new RegExp(`vida útil\\W{1,4}${life[1].replace('.', '\\.')} (?:hrs|horas)`));
        // Ningún dato sin una regla que lo compruebe.
        expect(/IP\d\d|IK\d\d|Garantía de|Mean Well|Vida útil de/.test(text), where).toBe(true);
      }
    }
  }
});
