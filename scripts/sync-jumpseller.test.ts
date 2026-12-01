// scripts/sync-jumpseller.test.ts
// Pruebas de la sincronización con Jumpseller, sin red: la API se simula con fixtures
// que tienen la forma real de las respuestas (incluido un cost_per_item falso), y el
// servidor de fotos (imagen para compartir) con un PNG de 600×600. Los adjuntos (fichas
// técnicas en PDF) tienen la forma real de products/<id>/attachments.json.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createJumpsellerClient, JumpsellerApiError, type FetchLike } from './jumpseller/client';
import { runSync } from './sync-jumpseller';
import { findForbiddenKeys, OUTPUT_PATHS } from './jumpseller/write';
import type { BaselineEntry } from './jumpseller/diff';
import type { ProductImageFacts, SnapshotProduct } from '../src/data/catalog/jumpseller.types';
import type { ImageFetch } from './jumpseller/og-images';
import { baseFromSnapshot, newSiteId, slugifySiteId } from '../src/data/catalog/build';
import { LEGACY_SITE_IDS } from '../src/data/catalog/legacy-ids';

const FIX = join(__dirname, 'fixtures/jumpseller');
const fixture = (f: string) => JSON.parse(readFileSync(join(FIX, f), 'utf8'));
const LOGIN = 'tienda-login';
const TOKEN = 'TOKEN-SUPER-SECRETO-123';
const noSleep = async () => {};

type Reply = { status: number; body?: unknown; headers?: Record<string, string> };
function fakeFetch(route: (url: URL) => Reply) {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const fn: FetchLike = async (input, init) => {
    calls.push({ url: input, headers: init?.headers ?? {} });
    const r = route(new URL(input));
    return {
      ok: r.status >= 200 && r.status < 300,
      status: r.status,
      headers: { get: (n: string) => r.headers?.[n] ?? null },
      json: async () => r.body,
    };
  };
  return { fn, calls };
}

const pdfUrl = (id: number, hash: string, file: string) =>
  `https://images.jumpseller.com/store/elights-cl/${id}/attachments/${hash}/${file}?1665090171`;
/** Adjuntos por producto: uno con tilde en el nombre; otro con dos PDF (desordenados) y un archivo que no es PDF. */
const ATTACHMENTS: Record<number, unknown[]> = {
  2301098: [{ attachment: { id: 28254391, customer_url: pdfUrl(2301098, '1d392cc84d9b9c62f9306131a3e213ce', 'FT_ALUMBRADO_PÚBLICO_40W_eLIGHTS.cl.pdf') } }],
  2254290: [
    { attachment: { id: 74377856, customer_url: pdfUrl(2254290, 'e01251fc442f397a6a4a6216af5f1e15', 'proyector-200w.pdf') } },
    { attachment: { id: 74377752, customer_url: pdfUrl(2254290, '04fb40497ab8bccfa6df99d8d9b61757', 'proyector-100w.pdf') } },
    { attachment: { id: 74377900, customer_url: pdfUrl(2254290, '9f0e', 'curva-200w.ies') } },
  ],
};

/** API simulada desde los fixtures, paginando de a `limit`. `attachmentStatus` permite que un producto responda con error. */
function apiFromFixtures(
  products = fixture('products-available.json'),
  categories = fixture('categories.json'),
  count?: number | number[],
  attachmentStatus: (id: number) => number = () => 200,
) {
  let countCalls = 0;
  return fakeFetch(url => {
    const attachments = url.pathname.match(/\/products\/(\d+)\/attachments\.json$/);
    if (attachments) {
      const id = Number(attachments[1]);
      const status = attachmentStatus(id);
      return status === 200 ? { status, body: ATTACHMENTS[id] ?? [] } : { status };
    }
    const limit = Number(url.searchParams.get('limit') ?? 50);
    const page = Number(url.searchParams.get('page') ?? 1);
    const slice = (arr: unknown[]) => arr.slice((page - 1) * limit, page * limit);
    if (url.pathname.endsWith('/products/status/available/count.json')) {
      const c = Array.isArray(count) ? count[Math.min(countCalls++, count.length - 1)] : count;
      return { status: 200, body: { count: c ?? products.length } };
    }
    if (url.pathname.endsWith('/products/status/available.json')) return { status: 200, body: slice(products) };
    if (url.pathname.endsWith('/categories.json')) return { status: 200, body: slice(categories) };
    return { status: 404 };
  });
}

/**
 * Servidor de fotos simulado: un PNG de 600×600 y 98.765 bytes (206 con Content-Range).
 * `status` permite que una foto responda con error.
 */
function fakeImages(status: (url: string) => number = () => 206) {
  const calls: string[] = [];
  const png = new Uint8Array(33);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(png.buffer).setUint32(16, 600);
  new DataView(png.buffer).setUint32(20, 600);
  const fn: ImageFetch = async url => {
    calls.push(url);
    const code = status(url);
    return {
      status: code,
      headers: { get: (n: string) => (code === 206 && n.toLowerCase() === 'content-range' ? 'bytes 0-32/98765' : null) },
      arrayBuffer: async () => png.slice().buffer,
    };
  };
  return { fn, calls };
}

/** Raíz temporal con los archivos de config que lee la sincronización. */
function tempRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'sync-js-'));
  mkdirSync(join(root, 'scripts/jumpseller'), { recursive: true });
  for (const f of ['denylist.json']) {
    cpSync(join(__dirname, 'jumpseller', f), join(root, 'scripts/jumpseller', f));
  }
  return root;
}

const legacy4: BaselineEntry[] = [
  { jumpseller_id: 2301098, name: 'ALUMBRADO PÚBLICO BESTLED 40W IP66 IK08', price: 105000 },
  { jumpseller_id: 2502343, name: 'Foco Dicroico LED Embutido SMD 1W Niquel', price: 2490 },
  { jumpseller_id: 2254290, name: 'PROYECTOR LED ANTIVANDÁLICO 200W IP66', price: 62400 },
  { jumpseller_id: 4320902, name: 'ALUMBRADO PÚBLICO MINI CROSS 60W IP66 IK08', price: 115000 },
];

async function run(root: string, argv: string[], extra: Partial<Parameters<typeof runSync>[0]> = {}) {
  const logs: string[] = [];
  const api = extra.fetchImpl ? null : apiFromFixtures();
  // Siempre un servidor de fotos simulado: sin él, cada prueba haría pedidos reales
  const images = extra.imageFetch ? null : fakeImages();
  const code = await runSync({
    argv,
    env: { JUMPSELLER_LOGIN: LOGIN, JUMPSELLER_TOKEN: TOKEN },
    root,
    log: m => logs.push(m),
    fetchImpl: api?.fn,
    imageFetch: images?.fn,
    sleep: noSleep,
    random: () => 0,
    loadLegacyBaseline: async () => legacy4,
    ...extra,
  });
  return { code, logs, api, images };
}

function readGenerated(root: string) {
  return Object.fromEntries(
    Object.entries(OUTPUT_PATHS).map(([k, rel]) => [k, existsSync(join(root, rel)) ? readFileSync(join(root, rel), 'utf8') : null]),
  ) as Record<keyof typeof OUTPUT_PATHS, string | null>;
}

function parseExport<T>(file: string, name: string): T {
  const start = file.indexOf(`${name}`);
  const eq = file.indexOf('= ', start) + 2;
  return JSON.parse(file.slice(eq, file.lastIndexOf(';')));
}

/** Fichas técnicas por producto (un producto por línea, con coma final). */
const datasheets = (root: string) =>
  JSON.parse(readGenerated(root).datasheets!.replace(/^[\s\S]*?= \{/, '{').replace(/,?\n\};\n$/, '\n}')) as Record<string, string[]>;

/** Datos de las fotos (un producto por línea, con coma final). */
const ogFacts = (root: string) =>
  JSON.parse(readGenerated(root).ogImages!.replace(/^[\s\S]*?= \{/, '{').replace(/,\n\};\n$/, '\n}')) as Record<string, ProductImageFacts>;

describe('cliente Jumpseller', () => {
  it('pagina hasta recibir una página corta', async () => {
    const items = [1, 2, 3].map(id => ({ product: { id } }));
    const api = fakeFetch(url => {
      const page = Number(url.searchParams.get('page'));
      return { status: 200, body: items.slice((page - 1) * 2, page * 2) };
    });
    const client = createJumpsellerClient({ login: LOGIN, token: TOKEN, fetchImpl: api.fn, sleep: noSleep, pageSize: 2 });
    const all = await client.fetchAvailableProducts();
    expect(all).toHaveLength(3);
    expect(api.calls).toHaveLength(2);
  });

  it('un 429 seguido de 200 funciona y espera según la ventana de la API', async () => {
    let n = 0;
    const api = fakeFetch(() => (n++ === 0 ? { status: 429, headers: { 'Jumpseller-PerSecondRateLimit-Remaining': '0' } } : { status: 200, body: { count: 5 } }));
    const sleep = vi.fn(async (_ms: number) => {});
    const client = createJumpsellerClient({ login: LOGIN, token: TOKEN, fetchImpl: api.fn, sleep, random: () => 0 });
    await expect(client.countAvailableProducts()).resolves.toBe(5);
    expect(sleep.mock.calls.some(([ms]) => ms >= 1000)).toBe(true);
  });

  it('reintenta errores 5xx y de red', async () => {
    let n = 0;
    const fn: FetchLike = async () => {
      n++;
      if (n === 1) throw new Error('ECONNRESET');
      if (n === 2) return { ok: false, status: 502, headers: { get: () => null }, json: async () => ({}) };
      return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ count: 7 }) };
    };
    const client = createJumpsellerClient({ login: LOGIN, token: TOKEN, fetchImpl: fn, sleep: noSleep });
    await expect(client.countAvailableProducts()).resolves.toBe(7);
    expect(n).toBe(3);
  });

  it('una respuesta cortada o con JSON inválido se reintenta', async () => {
    let n = 0;
    const fn: FetchLike = async () => {
      n++;
      return {
        ok: true, status: 200, headers: { get: () => null },
        json: async () => { if (n === 1) throw new SyntaxError('Unexpected end of JSON input'); return { count: 3 }; },
      };
    };
    const client = createJumpsellerClient({ login: LOGIN, token: TOKEN, fetchImpl: fn, sleep: noSleep });
    await expect(client.countAvailableProducts()).resolves.toBe(3);
    expect(n).toBe(2);
  });

  it('autentica solo con header Basic; la URL no lleva credenciales', async () => {
    const api = fakeFetch(() => ({ status: 200, body: { count: 1 } }));
    const client = createJumpsellerClient({ login: LOGIN, token: TOKEN, fetchImpl: api.fn, sleep: noSleep });
    await client.countAvailableProducts();
    const { url, headers } = api.calls[0];
    expect(headers.Authorization).toBe('Basic ' + Buffer.from(`${LOGIN}:${TOKEN}`).toString('base64'));
    expect(url).not.toMatch(/login|authtoken|token/i);
    expect(url).not.toContain(TOKEN);
  });

  it('401 no se reintenta y se informa como error de credenciales', async () => {
    const api = fakeFetch(() => ({ status: 401 }));
    const client = createJumpsellerClient({ login: LOGIN, token: TOKEN, fetchImpl: api.fn, sleep: noSleep });
    await expect(client.countAvailableProducts()).rejects.toMatchObject({ kind: 'auth' });
    expect(api.calls).toHaveLength(1);
    expect(new JumpsellerApiError('x', 'auth')).toBeInstanceOf(Error);
  });
});

describe('cliente Jumpseller: hora límite', () => {
  it('con 429 repetidos no espera ni reintenta más allá de la hora límite', async () => {
    let t = 0;
    const api = fakeFetch(() => ({ status: 429, headers: { 'Retry-After': '60' } }));
    const client = createJumpsellerClient({
      login: LOGIN, token: TOKEN, fetchImpl: api.fn, now: () => t, sleep: async ms => { t += ms; }, deadlineAt: 100_000,
    });
    await expect(client.fetchProductAttachments(1)).rejects.toMatchObject({ kind: 'deadline' });
    expect(t).toBeLessThan(100_000);
    expect(api.calls).toHaveLength(2);
  });

  it('pasada la hora límite no hace la solicitud', async () => {
    const api = fakeFetch(() => ({ status: 200, body: [] }));
    const client = createJumpsellerClient({ login: LOGIN, token: TOKEN, fetchImpl: api.fn, now: () => 5, deadlineAt: 5 });
    await expect(client.fetchProductAttachments(1)).rejects.toMatchObject({ kind: 'deadline' });
    expect(api.calls).toHaveLength(0);
  });
});

describe('sincronización completa', () => {
  let root: string;
  beforeEach(() => { root = tempRoot(); return () => rmSync(root, { recursive: true, force: true }); });

  it('--write genera los 3 archivos con los productos publicables y el informe', async () => {
    const { code, logs } = await run(root, ['--write', '--baseline', 'legacy']);
    expect(code, logs.join('\n')).toBe(0);
    const files = readGenerated(root);
    const snapshot = parseExport<SnapshotProduct[]>(files.snapshot!, 'jumpsellerSnapshot');
    expect(snapshot.map(p => p.jumpseller_id)).toEqual([2254290, 2301098, 2502343, 14582065]);

    const byId = new Map(snapshot.map(p => [p.jumpseller_id, p]));
    // Subcategoría sola → se sube por parent_id hasta la categoría principal
    expect(byId.get(2502343)!.categories).toEqual(['paneles-led']);
    expect(byId.get(2254290)!.categories).toEqual(['proyectores-led']);
    // Dos categorías principales, sin repetir
    expect(byId.get(14582065)!.categories).toEqual(['solar', 'alumbrado-publico']);
    // Nombre recortado y SKU sin caracteres invisibles
    expect(byId.get(2254290)!.name).toBe('PROYECTOR LED ANTIVANDÁLICO 200W IP66');
    expect(byId.get(2254290)!.sku).toBe('CHIPX200');
    // Variantes e imágenes ordenadas por posición; opciones recortadas
    const bestled = byId.get(2301098)!;
    expect(bestled.variants.map(v => v.sku)).toEqual(['APB401', 'APB407', 'APB40N', 'APB40F']);
    expect(bestled.variants[2].options[0].value).toBe('Luz Neutra - 4000K');
    expect(bestled.images.map(i => i.id)).toEqual([7785930, 7785929]);

    const summary = JSON.parse(readFileSync(join(root, 'reports/jumpseller-sync/summary.json'), 'utf8'));
    expect(summary.excluded.map((e: { jumpseller_id: number; reason: string }) => [e.jumpseller_id, e.reason])).toEqual([
      [2499415, 'sin-categoria'],
      [2506956, 'no-disponible'],
      [34540602, 'lista-de-exclusion'],
      [34549999, 'producto-de-prueba'],
    ]);
    const md = readFileSync(join(root, 'reports/jumpseller-sync/diff.md'), 'utf8');
    expect(md).toContain('Productos que salen del sitio');
    expect(md).toContain('4320902');
    // La tabla de precios ajustados a mano el 18-03-2026 salió del informe (dueño, 01-12-2026)
    expect(md).not.toContain('benchmark de mercado');
  });

  it('el costo (cost_per_item), el stock y la descripción cruda nunca llegan a la salida', async () => {
    await run(root, ['--write', '--baseline', 'legacy']);
    const { descriptions, ...rest } = readGenerated(root);
    for (const content of Object.values(rest)) {
      expect(content).not.toMatch(/cost_per_item|12345|55555|stock|description|Panel <b>|<script|onerror/);
    }
    expect(findForbiddenKeys(['{"cost_per_item": 1}'])).toEqual(['cost_per_item']);
    // un valor de especificación que diga "stock" no es la clave stock
    expect(findForbiddenKeys(['{"label":"Estado","value":"stock"}', '{"stock":3}'])).toEqual(['stock']);
    expect(findForbiddenKeys(['{"label":"Estado","value":"stock"}'])).toEqual([]);
    // la descripción solo llega limpia, a su propio archivo
    expect(descriptions).toContain('"text":"<p>Panel <strong>LED</strong> 40W para oficinas, salas de reuniones y pasillos</p>"');
    // la tabla, ordenada en los grupos de las fichas BESTLED y en texto plano
    expect(descriptions).toContain('"electricos":[{"label":"Potencia","value":"40W"}]');
    expect(descriptions).not.toMatch(/<script|alert|onerror|onclick|<img|style=|<span/);
    expect(descriptions).not.toMatch(/cost_per_item|"stock/);
  });

  it('las tildes se escriben en UTF-8', async () => {
    await run(root, ['--write', '--baseline', 'legacy']);
    const bytes = readFileSync(join(root, OUTPUT_PATHS.snapshot));
    expect(bytes.includes(Buffer.from('ALUMBRADO PÚBLICO', 'utf8'))).toBe(true);
    expect(bytes.toString('utf8')).not.toContain('\\u00da');
  });

  it('el snapshot y el índice de precios coinciden', async () => {
    await run(root, ['--write', '--baseline', 'legacy']);
    const files = readGenerated(root);
    const snapshot = parseExport<SnapshotProduct[]>(files.snapshot!, 'jumpsellerSnapshot');
    const index = parseExport<Record<string, { price: number; sku: string; variants: Record<string, { price: number }> }>>(files.priceIndex!, 'priceIndex');
    expect(Object.keys(index).map(Number).sort((a, b) => a - b)).toEqual(snapshot.map(p => p.jumpseller_id));
    for (const p of snapshot) {
      expect(index[p.jumpseller_id].price).toBe(p.price);
      for (const v of p.variants) expect(index[p.jumpseller_id].variants[v.id].price).toBe(v.price);
    }
    const hashes = Object.values(files).map(f => f!.match(/SNAPSHOT_HASH = '([0-9a-f]+)'/)![1]);
    expect(new Set(hashes).size).toBe(1);
  });

  it('product-links (aviso de despacho) sale del snapshot nuevo, con los ids registrados', async () => {
    await run(root, ['--write', '--baseline', 'legacy']);
    const files = readGenerated(root);
    const snapshot = parseExport<SnapshotProduct[]>(files.snapshot!, 'jumpsellerSnapshot');
    const links = JSON.parse(files.productLinks!.replace(/^[\s\S]*?productLinks[^=]*= \{/, '{').replace(/,?\n\};\n$/, '\n}')) as Record<
      string,
      { id: string; name: string; variants: Record<string, { sku: string; label: string }> }
    >;
    expect(Object.keys(links).map(Number).sort((a, b) => a - b)).toEqual(snapshot.map(p => p.jumpseller_id));
    // El id del sitio: el legado o el que esta misma sincronización acaba de registrar
    const siteIds = parseExport<Record<string, string>>(files.siteIds!, 'SITE_IDS');
    expect(Object.keys(siteIds).length).toBeGreaterThan(0);
    for (const p of snapshot) expect(links[p.jumpseller_id].id).toBe(LEGACY_SITE_IDS[p.jumpseller_id] ?? siteIds[p.jumpseller_id]);
    expect(links['2254290'].name).toBe('PROYECTOR LED ANTIVANDÁLICO 200W IP66');
    // BESTLED: las 4 variantes, con su SKU y la etiqueta del sitio
    expect(Object.values(links['2301098'].variants).map(v => v.sku).sort()).toEqual(['APB401', 'APB407', 'APB40F', 'APB40N']);
    expect(Object.values(links['2301098'].variants).every(v => v.label)).toBe(true);
    expect(files.productLinks).not.toMatch(/"price"\s*:/);
  });

  it('la salida es idéntica byte a byte aunque la API entregue otro orden', async () => {
    await run(root, ['--write', '--baseline', 'legacy']);
    const first = readGenerated(root);
    const root2 = tempRoot();
    const shuffled = [...fixture('products-available.json')].reverse();
    const cats = [...fixture('categories.json')].reverse();
    await run(root2, ['--write', '--baseline', 'legacy'], { fetchImpl: apiFromFixtures(shuffled, cats).fn });
    expect(readGenerated(root2)).toEqual(first);
    rmSync(root2, { recursive: true, force: true });
  });

  it('sin --write es una simulación: escribe el informe pero no los archivos del sitio', async () => {
    const { code } = await run(root, ['--baseline', 'legacy']);
    expect(code).toBe(0);
    expect(Object.values(readGenerated(root)).every(f => f === null)).toBe(true);
    expect(existsSync(join(root, 'reports/jumpseller-sync/diff.md'))).toBe(true);
  });

  it('el informe muestra cambios de precio en variantes', async () => {
    const withVariants: BaselineEntry[] = legacy4.map(b =>
      b.jumpseller_id === 2301098
        ? { ...b, variants: [{ id: 111887368, price: 70000, label: 'APB407 · 2700K' }, { id: 95224064, price: 108500 }, { id: 1, price: 5000, label: 'vieja' }] }
        : b,
    );
    await run(root, ['--baseline', 'legacy'], { loadLegacyBaseline: async () => withVariants });
    const md = readFileSync(join(root, 'reports/jumpseller-sync/diff.md'), 'utf8');
    expect(md).toContain('Cambios de precio en variantes');
    expect(md).toMatch(/⚠️ \| 2301098 \|[^\n]*APB407[^\n]*\$70\.000 \| \$119\.400/); // +70,6%: marcado
    expect(md).toContain('ya no existe');
    expect(md).toContain('variante nueva');
    const summary = JSON.parse(readFileSync(join(root, 'reports/jumpseller-sync/summary.json'), 'utf8'));
    expect(summary.flaggedVariantPriceChanges).toEqual([111887368]);
  });

  it('--save-raw solo acepta carpetas dentro de reports/', async () => {
    for (const dir of ['scripts/fixtures/jumpseller', 'tmp/raw', '/tmp/fuera', 'reports/../src']) {
      const { code, logs } = await run(root, ['--save-raw', dir, '--baseline', 'legacy']);
      expect(code, dir).toBe(2);
      expect(logs.join('\n')).toContain('reports/');
    }
  });

  it('--save-raw guarda solo campos validados (nunca costo ni stock) y se puede reproducir', async () => {
    const { code } = await run(root, ['--save-raw', 'reports/raw', '--baseline', 'legacy', '--write']);
    expect(code).toBe(0);
    const saved = readdirSync(join(root, 'reports/raw')).map(f => readFileSync(join(root, 'reports/raw', f), 'utf8')).join('\n');
    expect(saved).not.toMatch(/cost_per_item|12345|55555|"stock/);
    // la descripción (texto público) sí queda en el respaldo local: --from-dir la vuelve a limpiar igual
    expect(saved).toContain('"description"');
    const first = readGenerated(root);
    const root2 = tempRoot();
    // --from-dir no consulta los adjuntos: mantiene las fichas técnicas del sitio
    mkdirSync(join(root2, 'src/data/catalog'), { recursive: true });
    cpSync(join(root, OUTPUT_PATHS.datasheets), join(root2, OUTPUT_PATHS.datasheets));
    const fetchImpl = vi.fn();
    const again = await run(root2, ['--from-dir', join(root, 'reports/raw'), '--baseline', 'legacy', '--write'], { fetchImpl });
    expect(again.code).toBe(0);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(readGenerated(root2)).toEqual(first);
    rmSync(root2, { recursive: true, force: true });
  });

  it('registra una sola vez el id de un producto nuevo: no cambia aunque cambie su permalink', async () => {
    const nuevo = (permalink: string) => ({ product: { id: 999001, name: 'PANEL LED NUEVO 30W', permalink, price: 9990, status: 'available', sku: null, brand: null, featured: false, categories: [{ id: 286969, name: 'PANEL LED', parent_id: null }], images: [{ id: 1, url: 'https://images.jumpseller.com/x.png', position: 1 }], variants: [] } });
    const base = fixture('products-available.json');
    await run(root, ['--write', '--baseline', 'legacy'], { fetchImpl: apiFromFixtures([...base, nuevo('panel/nuevo-30w')]).fn });
    const idsFile = () => readFileSync(join(root, OUTPUT_PATHS.siteIds), 'utf8');
    expect(idsFile()).toContain('"999001": "panel-nuevo-30w"');
    const summary = JSON.parse(readFileSync(join(root, 'reports/jumpseller-sync/summary.json'), 'utf8'));
    expect(summary.newSiteIds).toContain(999001);
    // Jumpseller cambia el permalink: el id publicado se mantiene
    await run(root, ['--write', '--baseline', 'legacy'], { fetchImpl: apiFromFixtures([...base, nuevo('panel-nuevo-30w-ip40')]).fn });
    expect(idsFile()).toContain('"999001": "panel-nuevo-30w"');
    // y si deja de publicarse, el registro lo conserva (para no reutilizar ese id)
    await run(root, ['--write', '--baseline', 'legacy']);
    expect(idsFile()).toContain('"999001": "panel-nuevo-30w"');
  });

  it('un producto nuevo nunca recibe un id renombrado ni uno retirado (su 301 taparía la página)', async () => {
    const nuevo = (id: number, permalink: string) => ({ product: { id, name: `PANEL LED NUEVO ${id}`, permalink, price: 9990, status: 'available', sku: null, brand: null, featured: false, categories: [{ id: 286969, name: 'PANEL LED', parent_id: null }], images: [{ id: 1, url: 'https://images.jumpseller.com/x.png', position: 1 }], variants: [] } });
    const base = fixture('products-available.json');
    const products = [
      ...base,
      nuevo(999002, 'w-ip66'), // retirado en la PR 07 (hoy redirige a la campana NF3)
      nuevo(999003, 'campana-led-ufo-nf3-150w-150-lm/w-ip66'), // el id vigente de esa campana
      nuevo(999004, 'alumbrado-p%C3%BAblico-x/control-remoto-2.0'),
    ];
    expect(await run(root, ['--write', '--baseline', 'legacy'], { fetchImpl: apiFromFixtures(products).fn }).then(r => r.code)).toBe(0);
    const idsFile = readFileSync(join(root, OUTPUT_PATHS.siteIds), 'utf8');
    expect(idsFile).toContain('"999002": "w-ip66-999002"');
    expect(idsFile).toContain('"999003": "campana-led-ufo-nf3-150w-150-lm-w-ip66-999003"');
    expect(idsFile).toContain('"999004": "alumbrado-publico-x-control-remoto-2-0"');
  });

  it('el informe lista los SKU repetidos entre productos distintos', async () => {
    const dup = fixture('products-available.json') as { product: Record<string, unknown> }[];
    dup[1].product.sku = 'APB40N'; // mismo SKU que una variante del BESTLED 40W
    await run(root, ['--baseline', 'legacy'], { fetchImpl: apiFromFixtures(dup).fn });
    const summary = JSON.parse(readFileSync(join(root, 'reports/jumpseller-sync/summary.json'), 'utf8'));
    expect(summary.duplicateSkus).toEqual([{ sku: 'APB40N', jumpseller_ids: [2301098, 2502343] }]);
    expect(readFileSync(join(root, 'reports/jumpseller-sync/diff.md'), 'utf8')).toContain('SKU repetidos en Jumpseller');
  });

  it('--from-dir usa páginas guardadas sin llamar a la API (las fotos se revisan aparte, sin credenciales)', async () => {
    const fetchImpl = vi.fn();
    const { code, images } = await run(root, ['--from-dir', FIX, '--baseline', 'legacy', '--write'], { fetchImpl });
    expect(code).toBe(0);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(readGenerated(root).snapshot).toContain('2301098');
    expect(images!.calls).toHaveLength(4);
  });

  it('--write escribe la primera foto de cada producto (formato, peso y medidas) para la imagen para compartir', async () => {
    const { code, images } = await run(root, ['--write', '--baseline', 'legacy']);
    expect(code).toBe(0);
    const facts = ogFacts(root);
    expect(Object.keys(facts)).toEqual(['2254290', '2301098', '2502343', '14582065']);
    // la primera por posición, no la primera de la lista
    expect(facts['2301098']).toEqual({
      url: 'https://images.jumpseller.com/store/elights-cl/2301098/ALUMBRADO-PUBLICO-LED-SOLAR-eLIGHTS.cl.png?1653224159',
      format: 'png',
      bytes: 98_765,
      width: 600,
      height: 600,
    });
    expect(images!.calls).toHaveLength(4);
    const summary = JSON.parse(readFileSync(join(root, 'reports/jumpseller-sync/summary.json'), 'utf8'));
    expect(summary.ogImages).toEqual({ own: 4, fallback: 0, probed: 4, reused: 0, failed: [], heavy: [], otherFormat: [] });
    expect(readFileSync(join(root, 'reports/jumpseller-sync/diff.md'), 'utf8')).toContain('- Foto propia: 4 · imagen de la marca: 0');
  });

  it('la segunda sincronización no vuelve a pedir fotos que no cambiaron', async () => {
    await run(root, ['--write', '--baseline', 'legacy']);
    const first = readGenerated(root).ogImages;
    const again = await run(root, ['--write', '--baseline', 'legacy']);
    expect(again.code).toBe(0);
    expect(again.images!.calls).toHaveLength(0);
    expect(readGenerated(root).ogImages).toBe(first);
    const summary = JSON.parse(readFileSync(join(root, 'reports/jumpseller-sync/summary.json'), 'utf8'));
    expect(summary.ogImages).toMatchObject({ probed: 0, reused: 4 });
  });

  it('--recheck-images vuelve a pedir todas las fotos; si una falla, se mantiene su dato anterior', async () => {
    await run(root, ['--write', '--baseline', 'legacy']);
    const before = ogFacts(root);
    const again = await run(root, ['--write', '--baseline', 'legacy', '--recheck-images']);
    expect(again.code).toBe(0);
    expect(again.images!.calls).toHaveLength(4);
    let summary = JSON.parse(readFileSync(join(root, 'reports/jumpseller-sync/summary.json'), 'utf8'));
    expect(summary.ogImages).toMatchObject({ probed: 4, reused: 0 });
    const failing = fakeImages(url => (url.includes('/2502343/') ? 404 : 206));
    const third = await run(root, ['--write', '--baseline', 'legacy', '--recheck-images'], { imageFetch: failing.fn });
    expect(third.code).toBe(0);
    expect(ogFacts(root)['2502343']).toEqual(before['2502343']);
    summary = JSON.parse(readFileSync(join(root, 'reports/jumpseller-sync/summary.json'), 'utf8'));
    expect(summary.ogImages.failed.map((f: { id: number }) => f.id)).toEqual([2502343]);
  });

  it('una foto que da 404 no bloquea: sin dato, en el informe y en summary.json', async () => {
    const images = fakeImages(url => (url.includes('/2502343/') ? 404 : 206));
    const { code, logs } = await run(root, ['--write', '--baseline', 'legacy'], { imageFetch: images.fn });
    expect(code, logs.join('\n')).toBe(0);
    const facts = ogFacts(root);
    expect(facts['2502343']).toBeUndefined();
    expect(Object.keys(facts)).toHaveLength(3);
    const summary = JSON.parse(readFileSync(join(root, 'reports/jumpseller-sync/summary.json'), 'utf8'));
    expect(summary.ogImages.failed).toEqual([{ id: 2502343, reason: 'HTTP 404' }]);
    expect(summary.ogImages).toMatchObject({ own: 3, fallback: 1 });
    expect(readFileSync(join(root, 'reports/jumpseller-sync/diff.md'), 'utf8')).toContain('⚠️ No se pudieron revisar: 2502343');
    expect(logs.join('\n')).toContain('2502343 (HTTP 404)');
  });
});

describe('workflow del robot', () => {
  it('la PR del robot incluye todos los archivos generados', () => {
    const yml = readFileSync(join(__dirname, '../.github/workflows/sync-jumpseller.yml'), 'utf8');
    const block = yml.match(/add-paths: \|\n((?:\s+\S+\.generated\.ts\n)+)/);
    expect(block, 'add-paths').not.toBeNull();
    expect(block![1].trim().split(/\s+/).sort()).toEqual(Object.values(OUTPUT_PATHS).sort());
  });
});

describe('fichas técnicas en PDF', () => {
  let root: string;
  beforeEach(() => { root = tempRoot(); return () => rmSync(root, { recursive: true, force: true }); });
  const summary = () => JSON.parse(readFileSync(join(root, 'reports/jumpseller-sync/summary.json'), 'utf8'));
  const report = () => readFileSync(join(root, 'reports/jumpseller-sync/diff.md'), 'utf8');

  it('--write guarda los PDF de cada producto (codificados y en orden de adjunto); lo que no es PDF se informa', async () => {
    const { code, logs, api } = await run(root, ['--write', '--baseline', 'legacy']);
    expect(code, logs.join('\n')).toBe(0);
    expect(datasheets(root)).toEqual({
      2254290: [
        pdfUrl(2254290, '04fb40497ab8bccfa6df99d8d9b61757', 'proyector-100w.pdf'),
        pdfUrl(2254290, 'e01251fc442f397a6a4a6216af5f1e15', 'proyector-200w.pdf'),
      ],
      2301098: [pdfUrl(2301098, '1d392cc84d9b9c62f9306131a3e213ce', 'FT_ALUMBRADO_P%C3%9ABLICO_40W_eLIGHTS.cl.pdf')],
    });
    // una consulta por producto publicado, con Basic Auth
    const calls = api!.calls.filter(c => c.url.includes('/attachments.json'));
    expect(calls.map(c => new URL(c.url).pathname.split('/')[3]).sort()).toEqual(['14582065', '2254290', '2301098', '2502343']);
    expect(calls.every(c => c.headers.Authorization.startsWith('Basic '))).toBe(true);
    expect(summary().datasheets).toMatchObject({ checked: true, withPdf: 2, without: [2502343, 14582065], failed: [] });
    expect(summary().datasheets.rejected).toEqual([{ id: 2254290, url: pdfUrl(2254290, '9f0e', 'curva-200w.ies') }]);
    expect(report()).toContain('## Fichas técnicas (PDF)');
    expect(report()).toContain('- Con ficha: 2 · sin ficha: 2');
  });

  it('un producto que no se pudo consultar conserva sus fichas anteriores y queda en el informe', async () => {
    await run(root, ['--write', '--baseline', 'legacy']);
    const before = datasheets(root);
    const failing = apiFromFixtures(undefined, undefined, undefined, id => (id === 2301098 ? 500 : 200));
    const { code, logs } = await run(root, ['--write', '--baseline', 'legacy'], { fetchImpl: failing.fn });
    expect(code, logs.join('\n')).toBe(0);
    expect(datasheets(root)).toEqual(before);
    expect(summary().datasheets.failed.map((f: { id: number }) => f.id)).toEqual([2301098]);
    expect(report()).toContain('⚠️ No se pudieron consultar: 2301098');
    expect(logs.join('\n')).toContain('Fichas técnicas sin consultar');
  });

  it('--from-dir no consulta los adjuntos y mantiene las fichas de los productos publicados', async () => {
    await run(root, ['--write', '--baseline', 'legacy']);
    const before = datasheets(root);
    const fetchImpl = vi.fn();
    const { code } = await run(root, ['--from-dir', FIX, '--baseline', 'legacy', '--write'], { fetchImpl });
    expect(code).toBe(0);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(datasheets(root)).toEqual(before);
    expect(summary().datasheets).toMatchObject({ checked: false, withPdf: 2 });
  });
});

describe('credenciales', () => {
  let root: string;
  beforeEach(() => { root = tempRoot(); return () => rmSync(root, { recursive: true, force: true }); });

  it('sin credenciales falla limpio (código 3) sin escribir nada', async () => {
    const { code, logs } = await run(root, ['--write'], { env: {} });
    expect(code).toBe(3);
    expect(logs.join('\n')).toContain('JUMPSELLER_LOGIN');
    expect(existsSync(join(root, 'reports'))).toBe(false);
  });

  it('lee .env.local como dotenv: comillas, comentarios y la última aparición gana', async () => {
    writeFileSync(join(root, '.env.local'), [
      'JUMPSELLER_LOGIN=viejo',
      'JUMPSELLER_LOGIN="tienda-login"  ',
      "JUMPSELLER_TOKEN='TOKEN-SUPER-SECRETO-123' # token nuevo",
      '',
    ].join('\n'));
    const api = apiFromFixtures();
    const { code } = await run(root, ['--baseline', 'legacy'], { env: {}, fetchImpl: api.fn });
    expect(code).toBe(0);
    expect(api.calls[0].headers.Authorization).toBe('Basic ' + Buffer.from(`${LOGIN}:${TOKEN}`).toString('base64'));
  });

  it('las credenciales nunca aparecen en lo que se imprime, ni siquiera ante errores', async () => {
    const b64 = Buffer.from(`${LOGIN}:${TOKEN}`).toString('base64');
    for (const status of [401, 500, 200]) {
      const api = fakeFetch(url => (status === 200 && url.pathname.endsWith('count.json') ? { status: 200, body: { count: 999 } } : status === 200 ? { status: 200, body: [] } : { status }));
      const { logs } = await run(root, ['--write'], { fetchImpl: api.fn });
      const out = logs.join('\n');
      expect(out).not.toContain(TOKEN);
      expect(out).not.toContain(b64);
    }
  });
});

describe('resguardos: abortan sin tocar archivos', () => {
  let root: string;
  let before: ReturnType<typeof readGenerated>;
  beforeEach(async () => {
    root = tempRoot();
    const seed = await run(root, ['--write', '--baseline', 'legacy']);
    expect(seed.code, seed.logs.join('\n')).toBe(0);
    before = readGenerated(root);
    expect(before.snapshot).not.toBeNull();
    return () => rmSync(root, { recursive: true, force: true });
  });

  const products = () => fixture('products-available.json') as { product: Record<string, unknown> }[];

  async function expectAbort(reason: string, fetchImpl: FetchLike, extra = {}) {
    const { code, logs } = await run(root, ['--write', '--baseline', 'legacy'], { fetchImpl, ...extra });
    const out = logs.join('\n');
    expect(code, out).toBe(1);
    expect(out).toContain('ABORTADO');
    expect(out).toContain(reason);
    expect(readGenerated(root)).toEqual(before);
  }
  const oneEntryBaseline = { loadLegacyBaseline: async () => legacy4.slice(0, 1) };

  it('formato inesperado (zod)', async () => {
    const bad = products();
    bad[0].product.price = 'no-es-precio';
    await expectAbort('formato inesperado', apiFromFixtures(bad).fn);
  });

  it('el conteo de Jumpseller no coincide con lo recibido', async () => {
    await expectAbort('informa 99', apiFromFixtures(undefined, undefined, 99).fn);
  });

  it('el catálogo cambia mientras se descarga (conteo antes ≠ después)', async () => {
    await expectAbort('cambió durante la descarga', apiFromFixtures(undefined, undefined, [8, 9]).fn);
  });

  it('productos repetidos en la descarga (paginación desplazada)', async () => {
    const dup = products();
    dup[3] = dup[0];
    await expectAbort('repetidos', apiFromFixtures(dup).fn);
  });

  it('Jumpseller no devuelve productos', async () => {
    await expectAbort('no devolvió productos', apiFromFixtures([], undefined, 0).fn);
  });

  it('una categoría principal nueva sin mapear', async () => {
    const withNew = products();
    withNew[1].product.categories = [{ id: 9999999, name: 'NUEVA', parent_id: null }];
    await expectAbort('sin mapear', apiFromFixtures(withNew).fn, oneEntryBaseline);
  });

  it('un precio 0', async () => {
    const zero = products();
    zero[0].product.price = 0;
    await expectAbort('precio 0', apiFromFixtures(zero).fn, oneEntryBaseline);
  });

  it('una sincronización abortada no pide fotos, aunque haya fotos nuevas', async () => {
    const changed = products();
    for (const img of changed[0].product.images as { url: string }[]) img.url = img.url.replace('?', '-nueva?');
    // Control: sin el resguardo, la foto nueva sí se pide (simulación: no escribe los generados)
    const ok = await run(root, ['--baseline', 'legacy'], { fetchImpl: apiFromFixtures(changed).fn });
    expect(ok.code, ok.logs.join('\n')).toBe(0);
    expect(ok.images!.calls).toHaveLength(1);
    const big: BaselineEntry[] = Array.from({ length: 20 }, (_, i) => ({ jumpseller_id: i + 1, name: `P${i}`, price: 1000 }));
    const aborted = await run(root, ['--write', '--baseline', 'legacy'], { fetchImpl: apiFromFixtures(changed).fn, loadLegacyBaseline: async () => big });
    expect(aborted.code).toBe(1);
    expect(aborted.images!.calls).toHaveLength(0);
    expect(readGenerated(root)).toEqual(before);
  });

  it('caída de más de 15% respecto a la línea base', async () => {
    const big: BaselineEntry[] = Array.from({ length: 20 }, (_, i) => ({ jumpseller_id: i + 1, name: `P${i}`, price: 1000 }));
    await expectAbort('% menos', apiFromFixtures().fn, { loadLegacyBaseline: async () => big });
  });
});

describe('id de un producto nuevo (newSiteId)', () => {
  const none = new Set<string>();

  it('sale del permalink sin %XX ni tildes: React Router decodifica :id y no lo encontraría', () => {
    expect(newSiteId('alumbrado-p%C3%BAblico-x/control-remoto', 1, none)).toBe('alumbrado-publico-x-control-remoto');
    expect(slugifySiteId('Iluminación/Señalética')).toBe('iluminacion-senaletica');
  });

  it('puntos, comas y barras pasan a "-", sin guiones repetidos ni en los extremos', () => {
    expect(newSiteId('tubo-led-opal-vidrio-18w-120cm.-220v.-c/sensor-6500k', 1, none)).toBe('tubo-led-opal-vidrio-18w-120cm-220v-c-sensor-6500k');
    expect(newSiteId('cinta-led-led-verde-14,4w/m-72-leds/m-ip67-100-mt-220v', 1, none)).toBe('cinta-led-led-verde-14-4w-m-72-leds-m-ip67-100-mt-220v');
    expect(newSiteId('/-panel--100%-led-/', 1, none)).toBe('panel-100-led');
    expect(newSiteId('panel/nuevo-30w', 1, none)).toBe('panel-nuevo-30w'); // un permalink limpio queda igual que antes
  });

  it('un permalink sin letras ni números da producto-<id>', () => {
    expect(newSiteId('///', 77, none)).toBe('producto-77');
  });

  it('si el id está ocupado (también uno retirado), agrega el id de Jumpseller', () => {
    expect(newSiteId('w-ip66', 999002, new Set(['w-ip66']))).toBe('w-ip66-999002');
  });

  it('el catálogo tampoco asigna un id retirado a un producto todavía sin registrar', () => {
    const snap: SnapshotProduct = { jumpseller_id: 999002, name: 'PANEL NUEVO', permalink: 'w-ip66', sku: '', price: 1000, brand: null, featured: false, categories: ['paneles-led'], images: [], variants: [] };
    expect(baseFromSnapshot([snap], {}, {}, [])[0].id).toBe('w-ip66');
    expect(baseFromSnapshot([snap], {}, {}, [], new Set(['w-ip66']))[0].id).toBe('w-ip66-999002');
  });
});
