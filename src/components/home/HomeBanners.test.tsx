import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { renderToString } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { BANNER_INTERVAL_MS, COVER_INTERVAL_MS, HOME_BANNERS } from '@/config/homeBanners';
import HeroSection from './HeroSection';

const desktopQuery = '(min-width: 1024px) and (hover: hover) and (pointer: fine)';
const motionQuery = '(prefers-reduced-motion: reduce)';
let intersection: IntersectionObserverCallback;
const disconnect = vi.fn();
let queries: Map<string, { matches: boolean; listeners: Set<() => void> }>;

function media(desktop = true, reduced = false) {
  queries = new Map([
    [desktopQuery, { matches: desktop, listeners: new Set() }],
    [motionQuery, { matches: reduced, listeners: new Set() }],
  ]);
  vi.stubGlobal('matchMedia', (query: string) => {
    const state = queries.get(query) ?? { matches: false, listeners: new Set() };
    return {
      get matches() { return state.matches; },
      media: query,
      addEventListener: (_: string, fn: () => void) => state.listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => state.listeners.delete(fn),
    };
  });
}
const mount = () => render(<MemoryRouter><HeroSection /></MemoryRouter>);
const carousel = () => screen.getByRole('region', { name: 'Destacados' });
const next = () => screen.getByRole('button', { name: 'Banner siguiente' });
const point = (i: number) => screen.getByRole('button', { name: `Ir al banner ${i} de 6` });
// Sin argumento, el plazo de la portada: casi todas las pruebas parten en ella.
const tick = (ms = COVER_INTERVAL_MS) => act(() => vi.advanceTimersByTime(ms));
// HTML del servidor en un contenedor, para hidratarlo después (como la página prerenderizada).
function staticHtml() {
  const ui = <MemoryRouter><HeroSection /></MemoryRouter>;
  const silence = vi.spyOn(console, 'error').mockImplementation(() => {}); // useLayoutEffect de react-router en jsdom
  const container = document.createElement('div');
  container.innerHTML = renderToString(ui);
  silence.mockRestore();
  document.body.appendChild(container);
  return { ui, container };
}
function hydrate({ ui, container }: ReturnType<typeof staticHtml>) {
  const errors = vi.spyOn(console, 'error');
  render(ui, { container, hydrate: true });
  expect(errors).not.toHaveBeenCalled(); // sin diferencias de hidratación
  errors.mockRestore();
}
const live = () => carousel().querySelector('[aria-live]')!;
const current = (i: number) => expect(point(i)).toHaveAttribute('aria-current', 'true');
// jsdom 20 no tiene PointerEvent: un MouseEvent con pointerType basta para React.
function pointer(type: 'pointerover' | 'pointerout' | 'pointermove' | 'pointerdown' | 'pointerup', target: Element, pointerType = 'mouse', relatedTarget: Element | null = document.body) {
  const event = new MouseEvent(type, { bubbles: true, relatedTarget });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  act(() => { target.dispatchEvent(event); });
}
const setDesktopQuery = (matches: boolean) => act(() => {
  const query = queries.get(desktopQuery)!;
  query.matches = matches;
  query.listeners.forEach(fn => fn());
});

// Alto mínimo de la lámina desde 768 px (HomeBanners.css) y su valor en px a un ancho y con una letra
// del navegador dados. En rem (HomeBanners.css): con la letra de 16 px son 680, 480, 202 y 820 px. En el
// escritorio ancho (desde 1366 px y 85,375em), la mayor entre la medida en px y la de rem.
const SLIDE_HEIGHT_CSS = 'clamp(min(42.5rem, max(30rem, 35vw + 12.625rem)), 46.8vw, 51.25rem)';
const WIDE_HEIGHT_CSS = 'clamp(max(680px, 42.5rem), 46.8vw, max(820px, 51.25rem))';
const WIDE_MEDIA = '@media (min-width: 1366px) and (min-width: 85.375em) {';
const clamp = (min: number, value: number, max: number) => Math.max(min, Math.min(value, max));
const isWide = (width: number, font = 16) => width >= 1366 && width >= 85.375 * font;
const slideHeight = (width: number, font = 16) => isWide(width, font)
  ? clamp(Math.max(680, 42.5 * font), 0.468 * width, Math.max(820, 51.25 * font))
  : clamp(Math.min(42.5 * font, Math.max(30 * font, 0.35 * width + 12.625 * font)), 0.468 * width, 51.25 * font);
/** Ancho máximo del container (index.css) con la letra del navegador en `font` px. */
const containerMax = (font = 16) => Math.max(1400, 87.5 * font);
const WIDTHS_TO = 2560;
/**
 * Ancho en px que el atributo sizes pide a un ancho de pantalla, con la letra del navegador en `font`
 * px (en sizes, em y rem son esa letra) y `dpr` px de pantalla por punto. Solo los formatos que usamos.
 */
function sizesAt(sizes: string, width: number, font = 16, dpr = 1) {
  const px = (value: string, unit: string) => Number(value) * (unit === 'px' ? 1 : font);
  for (const entry of sizes.split(/,\s*(?![^(]*\))/)) {
    const match = entry.match(/^((?:\((?:min|max)-(?:width|resolution): [\d.]+(?:px|em|dppx)\)(?: and )?)*) ?(.+)$/)!;
    const fits = [...match[1].matchAll(/\((min|max)-(width|resolution): ([\d.]+)(px|em|dppx)\)/g)]
      .every(([, side, feature, value, unit]) => {
        const actual = feature === 'resolution' ? dpr : width;
        const limit = unit === 'dppx' ? Number(value) : px(value, unit);
        return side === 'min' ? actual >= limit : actual <= limit;
      });
    if (!fits) continue;
    const value = match[2];
    const calc = value.match(/^calc\(([\d.]+)vw \+ ([\d.]+)(px|rem)\)$/);
    if (calc) return Number(calc[1]) * width / 100 + px(calc[2], calc[3]);
    if (value === '100vw') return width;
    const length = value.match(/^([\d.]+)(px|rem)$/)!;
    return px(length[1], length[2]);
  }
  throw new Error(`sizes sin valor para ${width} px`);
}

/** Junta las fallas de un bucle largo y las informa al final (las primeras 50). Un expect por caso hacía
 *  que las pruebas de muchos anchos y letras pasaran de 15 s; el mensaje se arma solo si falla. */
function failures() {
  const list: string[] = [];
  return {
    check(ok: boolean, message: () => string) { if (!ok && list.length < 50) list.push(message()); },
    done() { expect(list).toEqual([]); },
  };
}

/** Contenido de un bloque @media de HomeBanners.css (hasta su llave de cierre). */
function cssBlock(css: string, header: string) {
  const start = css.indexOf(header);
  expect(start, header).toBeGreaterThanOrEqual(0);
  let depth = 0;
  for (let i = start; i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}' && --depth === 0) return css.slice(start + header.length, i);
  }
  throw new Error(`bloque sin cerrar: ${header}`);
}

beforeEach(() => {
  vi.useFakeTimers();
  media();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: IntersectionObserverCallback) { intersection = callback; }
    observe = vi.fn();
    disconnect = disconnect;
  });
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  disconnect.mockClear();
});

describe('Banners de portada', () => {
  it('deja la portada ocho segundos y las demás seis, y vuelve a la primera lámina', () => {
    expect([COVER_INTERVAL_MS, BANNER_INTERVAL_MS]).toEqual([8000, 6000]); // dueño, 05-12-2026
    mount();
    current(1);
    expect(live()).toHaveAttribute('aria-live', 'off');
    tick(COVER_INTERVAL_MS - 1);
    current(1);
    tick(1);
    current(2);
    tick(BANNER_INTERVAL_MS - 1);
    current(2);
    tick(1);
    current(3);
    // Las láminas 3 a 6, de a una: cada plazo se programa al mostrarse su lámina.
    for (let slide = 3; slide <= HOME_BANNERS.length + 1; slide++) {
      current(slide);
      tick(BANNER_INTERVAL_MS);
    }
    current(1);
    tick(COVER_INTERVAL_MS - 1); // la portada vuelve a durar su plazo completo
    current(1);
    tick(1);
    current(2);
  });

  it('al reanudar en una lámina de producto empieza su plazo completo de seis segundos', () => {
    mount();
    tick();
    current(2);
    tick(BANNER_INTERVAL_MS - 1000);
    pointer('pointerover', carousel());
    tick(16000);
    current(2);
    pointer('pointerout', carousel());
    tick(BANNER_INTERVAL_MS - 1);
    current(2);
    tick(1);
    current(3);
  });

  it('pausa temporalmente con el mouse y empieza un intervalo completo al salir', () => {
    mount();
    pointer('pointerover', carousel());
    tick(16000);
    current(1);
    expect(live()).toHaveAttribute('aria-live', 'polite');
    pointer('pointerout', carousel());
    tick();
    current(2);
  });

  it('un toque no pausa como el mouse, y mover el mouse adentro pausa aunque no se viera entrar', () => {
    mount();
    pointer('pointerover', carousel(), 'touch');
    tick();
    current(2);
    // El puntero ya estaba adentro al hidratar: no hubo entrada, solo movimiento interno.
    pointer('pointermove', screen.getByRole('button', { name: 'Banner siguiente' }));
    tick(16000);
    current(2);
  });

  it('en escritorio un toque (portátil táctil) no detiene la rotación, pero no rota con el dedo apoyado', () => {
    mount();
    pointer('pointerdown', live(), 'touch');
    fireEvent.touchStart(live());
    tick(16000);
    current(1);
    pointer('pointerup', live(), 'touch');
    tick();
    current(2);
    expect(screen.getByRole('button', { name: 'Pausar banners' })).toBeEnabled();
  });

  it('pausa mientras la pestaña está oculta', () => {
    mount();
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    fireEvent(document, new Event('visibilitychange'));
    tick();
    current(1);
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    fireEvent(document, new Event('visibilitychange'));
    tick();
    current(2);
  });

  it('pausa cuando el hero sale de la pantalla y desconecta el observador', () => {
    const view = mount();
    act(() => intersection([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver));
    tick();
    current(1);
    act(() => intersection([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
    tick();
    current(2);
    view.unmount();
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it('funciona sin IntersectionObserver y limpia los temporizadores y listeners', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const view = mount();
    tick();
    current(2);
    view.unmount();
    expect(vi.getTimerCount()).toBe(0);
    for (const state of queries.values()) expect(state.listeners.size).toBe(0);
  });

  it('pausa y reanuda con el mismo botón', () => {
    mount();
    const pause = screen.getByRole('button', { name: 'Pausar banners' });
    fireEvent.click(pause);
    tick();
    current(1);
    expect(pause).toHaveAccessibleName('Reanudar banners');
    fireEvent.click(pause);
    expect(screen.getByRole('button', { name: 'Pausar banners' })).toBe(pause);
    tick();
    current(2);
  });

  it('al entrar el foco se pausa hasta una reanudación explícita, aunque salga con Tab', () => {
    mount();
    fireEvent.focus(point(1), { relatedTarget: null });
    fireEvent.blur(point(1), { relatedTarget: document.body });
    tick(16000);
    current(1);
    expect(live()).toHaveAttribute('aria-live', 'polite');
    fireEvent.click(screen.getByRole('button', { name: 'Reanudar banners' }));
    tick();
    current(2);
  });

  it.each([
    ['el mouse', (button: HTMLElement) => { fireEvent.pointerDown(button); fireEvent.focus(button, { relatedTarget: null }); fireEvent.click(button, { detail: 1 }); }],
    ['el teclado', (button: HTMLElement) => { fireEvent.focus(button, { relatedTarget: null }); fireEvent.click(button); }],
    // Lector de pantalla en modo exploración o control por voz: foco y clic juntos, sin pointerdown.
    ['un lector de pantalla', (button: HTMLElement) => { fireEvent.focus(button, { relatedTarget: null }); fireEvent.mouseDown(button); fireEvent.mouseUp(button); fireEvent.click(button, { detail: 1 }); }],
  ])('«Pausar banners» pausa a la primera con %s y «Reanudar» reanuda', (_, activate) => {
    mount();
    const pause = screen.getByRole('button', { name: 'Pausar banners' });
    activate(pause);
    tick();
    current(1);
    expect(pause).toHaveAccessibleName('Reanudar banners');
    fireEvent.click(pause);
    tick();
    current(2);
    expect(pause).toHaveAccessibleName('Pausar banners');
  });

  it('el foco en una lámina la pausa aunque antes se reanudara: nunca queda inert', () => {
    mount();
    const pause = screen.getByRole('button', { name: 'Pausar banners' });
    fireEvent.focus(pause, { relatedTarget: null });
    fireEvent.click(pause);
    fireEvent.click(screen.getByRole('button', { name: 'Reanudar banners' }));
    expect(pause).toHaveAccessibleName('Pausar banners');
    const link = screen.getByRole('link', { name: /Explorar catálogo/ });
    fireEvent.focus(link, { relatedTarget: pause });
    tick(24000);
    current(1);
    expect(link.closest('[aria-roledescription="diapositiva"]')).not.toHaveAttribute('inert');
    expect(pause).toHaveAccessibleName('Reanudar banners');
  });

  it('entrar con Tab (primero al botón de pausa) pausa en el control siguiente', () => {
    mount();
    const pause = screen.getByRole('button', { name: 'Pausar banners' });
    const previous = screen.getByRole('button', { name: 'Banner anterior' });
    fireEvent.focus(pause, { relatedTarget: null });
    expect(pause).toHaveAccessibleName('Pausar banners');
    fireEvent.focus(previous, { relatedTarget: pause });
    fireEvent.blur(previous, { relatedTarget: document.body });
    tick(16000);
    current(1);
    expect(live()).toHaveAttribute('aria-live', 'polite');
  });

  it('tras «Reanudar», pasar con Tab a las flechas no vuelve a pausar', () => {
    mount();
    const pause = screen.getByRole('button', { name: 'Pausar banners' });
    fireEvent.focus(pause, { relatedTarget: null });
    fireEvent.click(pause);
    fireEvent.click(pause);
    fireEvent.focus(screen.getByRole('button', { name: 'Banner anterior' }), { relatedTarget: pause });
    tick();
    current(2);
  });

  it('al pasar de teléfono a escritorio la lámina con el foco queda activa, no inert', () => {
    media(false);
    mount();
    const slides = carousel().querySelectorAll('[aria-roledescription="diapositiva"]');
    const link = slides[3].querySelector('a')!;
    act(() => link.focus());
    setDesktopQuery(true);
    current(4);
    expect(slides[3]).not.toHaveAttribute('inert');
    expect(link).toHaveFocus();
    tick(16000);
    current(4);
  });

  it('el foco en el botón de pausa antes de hidratar no pausa: lo decide su clic', () => {
    const page = staticHtml();
    (page.container.querySelector('.home-banners button') as HTMLElement).focus();
    hydrate(page);
    tick();
    current(2);
    expect(screen.getByRole('button', { name: 'Pausar banners' })).toHaveFocus();
  });

  it('pausa si el foco ya estaba en el carrusel al hidratar', () => {
    // HTML estático con el foco en un enlace de la portada antes de que React hidrate: no hay
    // evento de foco que React vea, así que lo revisa el efecto inicial.
    const page = staticHtml();
    (page.container.querySelector('a[href="/catalogo"]') as HTMLElement).focus();
    hydrate(page);
    tick(24000);
    current(1);
    expect(screen.getByRole('button', { name: 'Reanudar banners' })).toBeEnabled();
  });

  it('en escritorio la página conserva un h1 expuesto mientras se ve otra lámina', () => {
    mount();
    const h1 = () => screen.getAllByRole('heading', { level: 1 });
    expect(h1()).toHaveLength(1);
    tick();
    current(2);
    expect(h1()).toHaveLength(1);
    expect(h1()[0]).toHaveTextContent('Iluminación LED profesional para proyectos, empresas y hogar');
    expect(h1()[0]).toHaveClass('sr-only');
    fireEvent.click(point(1));
    expect(h1()).toHaveLength(1);
    expect(h1()[0]).not.toHaveClass('sr-only');
  });

  it.each(['flecha', 'punto'])('detiene la rotación para la visita al usar %s', kind => {
    mount();
    fireEvent.click(kind === 'flecha' ? next() : point(2));
    current(2);
    tick(24000);
    current(2);
    expect(screen.getByRole('button', { name: 'Reanudar banners' })).toBeDisabled();
  });

  it('el gesto táctil detiene la rotación incluso si luego pasa a escritorio', () => {
    media(false);
    mount();
    fireEvent.touchStart(live());
    act(() => {
      const query = queries.get(desktopQuery)!;
      query.matches = true;
      query.listeners.forEach(fn => fn());
    });
    tick();
    current(1);
    expect(live()).toHaveAttribute('aria-live', 'polite');
  });

  it('no rota con reducir movimiento y respeta los cambios del sistema', () => {
    media(true, true);
    mount();
    tick(24000);
    current(1);
    expect(live()).toHaveAttribute('aria-live', 'polite');
    act(() => {
      const query = queries.get(motionQuery)!;
      query.matches = false;
      query.listeners.forEach(fn => fn());
    });
    tick();
    current(1); // cambiar la preferencia no revoca la pausa del usuario.
    fireEvent.click(screen.getByRole('button', { name: 'Reanudar banners' }));
    tick();
    current(2);
  });

  it('en teléfono no rota ni oculta tarjetas; el scroll actualiza el punto sin observador', () => {
    vi.unstubAllGlobals(); // matchMedia por defecto del setup: todas las consultas falsas.
    vi.stubGlobal('IntersectionObserver', undefined);
    mount();
    expect(live()).toHaveAttribute('aria-live', 'off');
    tick(24000);
    current(1);
    expect(screen.getAllByRole('group')).toHaveLength(6);
    // Las fotos entran después de hidratar a una región que no anuncia: el lector no lee sus alt.
    for (const banner of HOME_BANNERS) expect(screen.getByAltText(banner.imageAlt)).toBeInTheDocument();
    expect(live()).toHaveAttribute('aria-live', 'off');
    const track = live() as HTMLElement;
    Array.from(track.children).forEach((slide, i) => Object.defineProperty(slide, 'offsetLeft', { value: i * 300 }));
    fireEvent.scroll(track, { target: { scrollLeft: 600 } });
    current(3);
    const scrollTo = vi.fn();
    track.scrollTo = scrollTo;
    fireEvent.click(point(4));
    expect(scrollTo).toHaveBeenCalledWith({ left: 900, behavior: 'auto' });
  });

  it('en teléfono toma la lámina que el visitante deslizó antes de hidratar', () => {
    vi.unstubAllGlobals();
    vi.stubGlobal('IntersectionObserver', undefined);
    const page = staticHtml();
    const track = page.container.querySelector('.home-banner-track') as HTMLElement;
    Array.from(track.children).forEach((slide, i) => Object.defineProperty(slide, 'offsetLeft', { value: i * 300 }));
    Object.defineProperty(track, 'scrollLeft', { value: 600, configurable: true });
    hydrate(page);
    current(3);
  });

  it('al pasar de escritorio a teléfono el track muestra la lámina activa', () => {
    mount();
    fireEvent.click(point(4));
    const track = live() as HTMLElement;
    Array.from(track.children).forEach((slide, i) => Object.defineProperty(slide, 'offsetLeft', { value: i * 300 }));
    const scrollTo = vi.fn();
    track.scrollTo = scrollTo;
    act(() => {
      const query = queries.get(desktopQuery)!;
      query.matches = false;
      query.listeners.forEach(fn => fn());
    });
    expect(scrollTo).toHaveBeenCalledWith({ left: 900, behavior: 'auto' });
    current(4);
  });

  it('achicar y volver a agrandar la ventana no detiene la rotación', () => {
    mount();
    tick();
    tick(BANNER_INTERVAL_MS);
    current(3);
    const track = live() as HTMLElement;
    Array.from(track.children).forEach((slide, i) => Object.defineProperty(slide, 'offsetLeft', { value: i * 300 }));
    // Como el navegador: el desplazamiento propio también emite «scroll».
    track.scrollTo = ((options: ScrollToOptions) => { fireEvent.scroll(track, { target: { scrollLeft: options.left } }); }) as HTMLElement['scrollTo'];
    const setDesktop = (matches: boolean) => act(() => {
      const query = queries.get(desktopQuery)!;
      query.matches = matches;
      query.listeners.forEach(fn => fn());
    });
    setDesktop(false);
    current(3);
    setDesktop(true);
    tick(BANNER_INTERVAL_MS);
    current(4);
    expect(screen.getByRole('button', { name: 'Pausar banners' })).toBeEnabled();
  });

  it('desde tableta pide la foto al ancho con que se dibuja, no al de la pantalla', () => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
    mount();
    const css = readFileSync('src/components/home/HomeBanners.css', 'utf8');
    // El modelo de abajo copia estas fórmulas.
    expect(css).toContain(`min-height: ${SLIDE_HEIGHT_CSS};`);
    expect(css).toContain(`min-height: ${WIDE_HEIGHT_CSS};`);
    const bad = failures();
    for (const banner of HOME_BANNERS) {
      const sizes = screen.getByAltText(banner.imageAlt).getAttribute('sizes')!;
      // Ni más chica que la foto dibujada (se vería borrosa) ni más de 2 px más grande. La ilustración va
      // entera (al ancho de la lámina) antes del escritorio ancho. Con la letra del navegador agrandada la
      // lámina es la de 16 px en un ancho proporcionalmente menor (medidas en rem y em), salvo el respaldo
      // de tableta angosta, que dibuja la foto entera al ancho de la lámina. Con letra de 9 y 12 px sizes
      // puede pedir hasta un 5 % de más (como antes).
      for (const font of [9, 12, 16, 18, 20, 24, 32]) {
        for (let width = 768; width <= WIDTHS_TO; width += 1) {
          const fallback = width <= 47.9375 * font;
          const cover = Math.max(width, slideHeight(width, font) * 2000 / 936);
          const drawn = fallback || (banner.illustration && !isWide(width, font)) ? width : cover;
          const asked = sizesAt(sizes, width, font);
          const label = () => `${banner.id} en ${width} px con letra de ${font} px: pide ${asked}, se dibuja a ${drawn}`;
          bad.check(asked >= drawn - 0.5, label);
          bad.check(asked <= (font < 16 ? drawn * 1.05 : drawn + 2), label);
        }
      }
    }
    bad.done();
  });

  it('la foto de la portada también pide el ancho con que se dibuja desde tableta', () => {
    const css = readFileSync('src/components/home/HomeBanners.css', 'utf8');
    const flat = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim();
    // La lámina de la portada (.home-cover-content) tiene los altos del modelo de abajo: el de tableta,
    // el del respaldo de letra agrandada (720 px) y el de escritorio ancho.
    const heights = (value: string) => `.home-banner-slide, .home-banner-content, .home-cover-content { min-height: ${value}; }`;
    expect(flat(cssBlock(css, '@media (min-width: 768px) {'))).toContain(heights(SLIDE_HEIGHT_CSS));
    expect(flat(cssBlock(css, '@media (min-width: 768px) and (max-width: 47.9375em) {'))).toContain(heights('720px'));
    expect(flat(cssBlock(css, WIDE_MEDIA))).toContain(heights(WIDE_HEIGHT_CSS));
    const { container } = mount();
    const hero = container.querySelector('img[fetchpriority="high"]')!;
    // Cubre la lámina en todos los anchos y sin tope de alto: las reglas de contain y de --alto-foto son
    // de las fotos de las demás láminas.
    expect(hero).toHaveClass('object-cover');
    expect(hero.closest('.home-banner-image')).toBeNull();
    const sizes = hero.getAttribute('sizes')!;
    // De 1024 a 1135 px (y desde 64em) pide 1281 px aunque se dibuje a menos: con la letra mínima de
    // Chrome el texto estira la lámina y la foto se dibuja a más de 1280 px (HeroSection).
    const guarded = (width: number, font: number) => width >= 1024 && width >= 64 * font && width <= 1135;
    const bad = failures();
    for (let width = 768; width <= WIDTHS_TO; width += 1) {
      const drawn = Math.max(width, slideHeight(width) * 2000 / 936);
      const asked = sizesAt(sizes, width);
      const label = () => `${width} px: pide ${asked}, se dibuja a ${drawn}`;
      bad.check(asked >= drawn - 0.5, label);
      bad.check(guarded(width, 16) ? asked === 1281 : asked <= drawn + 2, label);
      // Con más de 1 px por punto, de 768 a 1135 px pide 1281 (la de 2000, como antes): con la letra
      // mínima, la foto estirada ya pasa de 1280 px de pantalla. Fuera de ese tramo, lo mismo que con 1.
      const dense = sizesAt(sizes, width, 16, 1.1);
      bad.check(width <= 1135 ? dense === 1281 : dense === asked, () => `${width} px con 1,1 px por punto: pide ${dense}`);
    }
    // En tableta (768 a 1023 px) pide menos de 1280: una pantalla de 1 px por punto baja la de 1280.
    expect(sizesAt(sizes, 768)).toBeLessThan(1280);
    expect(sizesAt(sizes, 1023)).toBeLessThan(1280);
    // Con otra letra: el modelo de las láminas, salvo en el respaldo, donde la portada sigue cubierta con
    // 720 px de alto (si el texto la estira, se dibuja más ancha y pide igual la de 2000).
    for (const font of [9, 12, 18, 20, 24, 32]) {
      for (let width = 768; width <= WIDTHS_TO; width += 1) {
        const fallback = width <= 47.9375 * font;
        const height = fallback ? 720 : slideHeight(width, font);
        const drawn = Math.max(width, height * 2000 / 936);
        const asked = sizesAt(sizes, width, font);
        const label = () => `${width} px con letra de ${font} px: pide ${asked}, se dibuja a ${drawn}`;
        bad.check(asked >= drawn - 0.5, label);
        bad.check(!fallback && guarded(width, font) ? asked === 1281 : asked <= (font < 16 ? drawn * 1.05 : drawn + 2), label);
      }
    }
    bad.done();
  });

  it('desde 768 px cada producto queda entero y a la derecha del bloque de texto, también con otra letra', () => {
    const css = readFileSync('src/components/home/HomeBanners.css', 'utf8');
    // El modelo copia estas reglas de HomeBanners.css: si cambian, hay que cambiar el modelo.
    for (const rule of [
      '--edge: max(1rem, 3vw)',
      'object-position: clamp(100%, calc(var(--product-right, 0.5) * 100% + (1 - var(--product-right, 0.5)) * 100vw - var(--edge)), 0%) top',
      '--text-edge: calc(1rem + max(min(22rem, 0.48 * (100% - 2rem)), 0.42 * (100% - 2rem)))',
      '--text-edge: calc(max(0px, (100% - max(1400px, 87.5rem)) / 2) + 1rem + min(36rem, 0.44 * (min(100%, max(1400px, 87.5rem)) - 2rem)))',
      '--text-edge: calc(max(0px, (100% - max(1400px, 87.5rem)) / 2) + 1rem + 36rem)',
      '.home-banner-image img { object-fit: cover; object-position: center top; }',
    ]) expect(css).toContain(rule);
    // El velo copia el ancho real de la columna de texto de cada bloque: si la columna se ensancha sin
    // cambiar el velo, el modelo de abajo ya no diría dónde termina el texto.
    for (const [header, column] of [
      ['@media (min-width: 768px) {', 'max(min(22rem, 48%), 42%)'],
      ['@media (min-width: 768px) and (min-width: 64em) {', 'min(36rem, 44%)'],
      [WIDE_MEDIA, '36rem'],
    ]) expect(cssBlock(css, header), header).toContain(`.home-banner-content > div { max-width: ${column}; }`);
    // La portada (HeroSection) no está en este modelo: su luminaria es diagonal y su recuadro sería
    // aproximado. Con letra de 26 a 32 px, entre 1366 y ~1540 px su título roza la luminaria, igual
    // que con 16 px en el ancho equivalente de tableta (lo aprobado el 05-12-2026).
    // Con la letra del navegador agrandada el escritorio ancho empezaba en 1366 px, con el texto en rem y la
    // lámina en px: con 20 px el título de alumbrado público ya pisaba la luminaria. El respaldo de tableta
    // angosta (w ≤ 47,9375em) tiene su propia prueba.
    for (const banner of HOME_BANNERS) {
      const { left, right } = banner.product;
      expect(left, banner.id).toBeGreaterThanOrEqual(0);
      expect(right, banner.id).toBeGreaterThan(left);
      expect(right, banner.id).toBeLessThanOrEqual(1);
    }
    const bad = failures();
    for (const font of [9, 12, 16, 18, 20, 24, 32]) {
      const C = containerMax(font);
      for (let width = 768; width <= WIDTHS_TO; width += 1) {
        if (width <= 47.9375 * font) continue;
        const inside = Math.min(width, C) - 2 * font; // el contenido del container
        const margin = Math.max(0, (width - C) / 2);
        const wide = isWide(width, font);
        const textEdge = wide ? margin + font + 36 * font
          : width >= 64 * font ? margin + font + Math.min(36 * font, 0.44 * inside)
          : font + Math.max(Math.min(22 * font, 0.48 * inside), 0.42 * inside);
        const height = slideHeight(width, font);
        for (const banner of HOME_BANNERS) {
          const { left, right } = banner.product;
          let start: number, end: number;
          if (wide) {
            // Cubre la lámina, centrada a lo ancho (la ilustración también).
            const drawn = Math.max(width, height * 2000 / 936);
            const offset = (width - drawn) / 2;
            [start, end] = [offset + left * drawn, offset + right * drawn];
          } else if (banner.illustration) {
            // Entera (contain): se dibuja al ancho de la lámina.
            [start, end] = [left * width, right * width];
          } else {
            const drawn = Math.max(width, height * 2000 / 936);
            const edge = Math.max(font, 0.03 * width);
            const offset = Math.min(0, Math.max(width - drawn, width - edge - right * drawn));
            [start, end] = [offset + left * drawn, offset + right * drawn];
          }
          const label = `${banner.id} en ${width} px con letra de ${font} px`;
          bad.check(start >= textEdge, () => `${label}: empieza bajo el texto (${start} < ${textEdge})`);
          bad.check(end <= width, () => `${label}: se corta a la derecha (${end} > ${width})`);
        }
      }
    }
    bad.done();
  });

  it('con la letra agrandada en una tableta angosta, el texto (48 %) nunca pisa la foto entera', () => {
    const css = readFileSync('src/components/home/HomeBanners.css', 'utf8');
    const fallback = cssBlock(css, '@media (min-width: 768px) and (max-width: 47.9375em) {');
    expect(fallback).toContain('.home-banner-content > div { max-width: 48%; }');
    expect(fallback).toContain('.home-banner-image img { object-fit: contain; object-position: center; }');
    // La foto entera se dibuja al ancho de la lámina (es más ancha que alta): el texto termina en el
    // 48 % del contenedor y cada producto empieza después.
    for (let width = 768; width <= 1365; width += 1) {
      const textEdge = 16 + 0.48 * (width - 32);
      for (const banner of HOME_BANNERS) expect(banner.product.left * width, `${banner.id} en ${width} px`).toBeGreaterThanOrEqual(textEdge);
    }
  });

  it('desde 768 px las medidas van en rem y em, para que la letra agrandada no rompa el encuadre', () => {
    const css = readFileSync('src/components/home/HomeBanners.css', 'utf8');
    for (const header of ['@media (min-width: 768px) {', '@media (min-width: 768px) and (min-width: 64em) {', WIDE_MEDIA]) {
      // Un largo en px solo va como el mayor entre él y el mismo en rem (con 16 px): con letra de 16 px o
      // menos manda el px (lo aprobado) y con la letra agrandada, el rem. El ancho del container es uno.
      const body = cssBlock(css, header).replace(/\/\*[\s\S]*?\*\//g, '');
      const pairs = [...body.matchAll(/max\((\d+(?:\.\d+)?)px, (\d+(?:\.\d+)?)rem\)/g)];
      for (const [pair, px, rem] of pairs) expect(Number(px), `${header} ${pair}`).toBe(16 * Number(rem));
      const lengths = body.replace(/max\(\d+(?:\.\d+)?px, \d+(?:\.\d+)?rem\)/g, '').match(/\b\d+(\.\d+)?px\b/g) ?? [];
      expect(lengths.filter(px => px !== '0px'), header).toEqual([]);
    }
    expect(css).not.toMatch(/max-width: 1023px/); // un ancho fraccionario (1023,2 px) caía en el hueco
    // Con la letra en 9 px, 64em son 576 px: sin el piso de 768px caería sobre el teléfono.
    expect(css).not.toMatch(/@media \(min-width: 64em\)/);
  });

  it('el ancho máximo del container crece con la letra agrandada y nunca baja de 1400 px', () => {
    // Las fórmulas del velo (--text-edge) y el modelo de geometría lo copian: max(1400px, 87.5rem).
    const index = readFileSync('src/index.css', 'utf8');
    expect(cssBlock(index, '@layer components {').replace(/\/\*[\s\S]*?\*\//g, '').trim()).toBe('.container { max-width: max(1400px, 87.5rem); }');
    expect(readFileSync('tailwind.config.ts', 'utf8')).toMatch(/container: \{[^}]*screens: \{\s*"2xl": "1400px",?\s*\}/);
    expect(containerMax(16)).toBe(1400);
    expect(containerMax(20)).toBe(1750);
  });

  it('desde 768 px la foto conserva el alto de diseño aunque el texto haga crecer la lámina', () => {
    const css = readFileSync('src/components/home/HomeBanners.css', 'utf8');
    const flat = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim();
    const tablet = flat(cssBlock(css, '@media (min-width: 768px) {'));
    // El menor entre el alto mínimo de la lámina (rem) y el mismo alto con la letra del navegador
    // (em con font-size: medium): con la letra del navegador son iguales.
    expect(tablet).toContain(flat(`.home-banner-slide > .home-banner-image { font-size: medium; --alto-foto: min(
      ${SLIDE_HEIGHT_CSS}, ${SLIDE_HEIGHT_CSS.replace(/rem/g, 'em')});`));
    expect(css).toContain(`min-height: ${SLIDE_HEIGHT_CSS};`);
    expect(tablet).toContain('.home-banner-slide > .home-banner-image img { max-height: var(--alto-foto); }');
    // El fundido solo tiene alto si sobra lámina bajo la foto (nunca una máscara: cambiaba los píxeles).
    expect(tablet).toContain('--fundido: min(3rem, max(0px, 100% - var(--alto-foto) - 0.125rem));');
    expect(tablet).toContain('top: calc(var(--alto-foto) - var(--fundido)); height: var(--fundido);');
    expect(css).not.toMatch(/\.home-banner-slide > \.home-banner-image \{[^}]*mask-image/);
    // Qué bloques tocan la capa de la foto, en este orden: teléfono, tableta (el tope), respaldo de letra
    // agrandada y escritorio ancho (sin tope, como antes). El bloque de 64em no la toca: si la anulara,
    // el tope no regiría de 1024 a 1365 px.
    const blocks = [...css.matchAll(/@media [^{]+\{/g)].map(m => m[0]);
    const touching = blocks.filter(header => cssBlock(css, header).includes('.home-banner-slide > .home-banner-image'));
    expect(touching).toEqual([
      '@media (max-width: 767.98px) {',
      '@media (min-width: 768px) {',
      '@media (min-width: 768px) and (max-width: 47.9375em) {',
      WIDE_MEDIA,
    ]);
    for (const header of touching.slice(2)) {
      expect(flat(cssBlock(css, header)), header).toContain('.home-banner-slide > .home-banner-image img { max-height: none; } .home-banner-slide > .home-banner-image::after { content: none; }');
    }
  });

  it('los bloques van en orden: cada uno reemplaza al anterior en la cascada', () => {
    const css = readFileSync('src/components/home/HomeBanners.css', 'utf8');
    const order = [
      '@media (max-width: 767.98px) {',
      '@media (min-width: 768px) {',
      '@media (min-width: 768px) and (min-width: 64em) {',
      '@media (min-width: 768px) and (max-width: 47.9375em) {',
      '@media (min-width: 1024px) and (max-width: 47.9375em) {',
      WIDE_MEDIA,
    ].map(header => css.indexOf(header));
    expect(order.every(index => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // Sin hueco entre el teléfono y la tableta con un ancho fraccionario (767,2 px): el CSS y el
    // <source> de la foto vertical usan el mismo corte.
    expect(css).not.toMatch(/max-width: 767px/);
    const { container } = staticHtml();
    const media = [...container.querySelectorAll('source')].map(source => source.getAttribute('media'));
    expect(media.length).toBeGreaterThan(0);
    expect(new Set(media)).toEqual(new Set(['(max-width: 767.98px)']));
    container.remove();
  });

  it('la columna de texto de tableta no pasa del 48 % y la fila de botones baja de línea antes de 32rem', () => {
    const css = readFileSync('src/components/home/HomeBanners.css', 'utf8');
    const tablet = cssBlock(css, '@media (min-width: 768px) {');
    // La columna y el borde del velo (que usa el modelo de geometría) dicen lo mismo.
    expect(tablet).toContain('.home-banner-content > div { max-width: max(min(22rem, 48%), 42%); }');
    expect(tablet).toContain('--text-edge: calc(1rem + max(min(22rem, 0.48 * (100% - 2rem)), 0.42 * (100% - 2rem)));');
    // Con 16 px la fila más larga mide 494 px (alumbrado público): 32rem (512 px) no la parte.
    expect(tablet).toContain('.home-banner-actions { width: max-content; max-width: min(calc(100vw - 2rem), 32rem); flex-wrap: wrap; }');
    // En el respaldo, el título como en main (3rem desde 1024 px).
    expect(cssBlock(css, '@media (min-width: 1024px) and (max-width: 47.9375em) {')).toContain('.home-banners .home-banner-title { font-size: 3rem; line-height: 1; }');
  });

  it('el interlineado del recuadro superior sigue a la letra que se dibuja (16 px con 0,75rem)', () => {
    const css = readFileSync('src/components/home/HomeBanners.css', 'utf8');
    expect(css).toContain('.home-banners .home-banner-eyebrow { line-height: 1.33334; }');
    expect(Math.floor(12 * 1.33334 * 64) / 64).toBe(16); // en px de diseño, como el 1rem de text-xs
    const { container } = staticHtml();
    expect(container.querySelectorAll('.home-banner-eyebrow')).toHaveLength(HOME_BANNERS.length + 1);
    container.remove();
  });

  it('el título de cada lámina cambia de tamaño con los cortes en em, no con los de Tailwind en px', () => {
    const css = readFileSync('src/components/home/HomeBanners.css', 'utf8');
    const { container } = staticHtml();
    const titles = [...container.querySelectorAll('.home-banner-title')];
    expect(titles).toHaveLength(HOME_BANNERS.length + 1); // la portada y cada lámina
    for (const title of titles) expect(title.className).not.toMatch(/\b(sm|md|lg|xl):/);
    container.remove();
    // Lo mismo que daban md:text-4xl y lg:text-5xl con 16 px.
    const size = (header: string) => cssBlock(css, header).match(/\.home-banner-title \{ ([^}]*) \}/)?.[1];
    expect(size('@media (min-width: 768px) {')).toBe('font-size: 2.25rem; line-height: 2.5rem;');
    expect(size('@media (min-width: 768px) and (min-width: 64em) {')).toBe('font-size: 3rem; line-height: 1;');
    expect(size(WIDE_MEDIA)).toBe('font-size: 3rem; line-height: 1;');
  });

  it('el encuadre de cada foto va en el HTML del servidor, antes de hidratar', () => {
    const { container } = staticHtml();
    for (const banner of HOME_BANNERS) {
      const image = container.querySelector(`[data-banner-image="${banner.id}"]`) as HTMLElement;
      expect(image.style.getPropertyValue('--product-right')).toBe(String(banner.product.right));
    }
    container.remove();
  });

  it('las ocultas tienen aria-hidden y un atributo inert real, que retira sus enlaces del Tab', () => {
    mount();
    const slides = carousel().querySelectorAll('[aria-roledescription="diapositiva"]');
    expect(slides[0]).not.toHaveAttribute('aria-hidden');
    expect(slides[0]).not.toHaveAttribute('inert');
    for (const slide of Array.from(slides).slice(1)) {
      expect(slide).toHaveAttribute('aria-hidden', 'true');
      expect(slide).toHaveAttribute('inert', '');
    }
    fireEvent.click(next());
    expect(slides[0]).toHaveAttribute('inert', '');
    expect(slides[1]).not.toHaveAttribute('inert');
  });

  it('monta las imágenes restantes aunque la foto del hero cargara antes de hidratar', () => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
    mount();
    for (const banner of HOME_BANNERS) expect(screen.getByAltText(banner.imageAlt)).toBeInTheDocument();
    expect(screen.getByAltText(HOME_BANNERS[3].imageAlt)).toBeInTheDocument();
    expect(screen.getByAltText(HOME_BANNERS[1].imageAlt)).toBeInTheDocument();
  });

  it.each(['load', 'plazo'])('monta las imágenes con %s si la foto aún no termina', kind => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(false);
    const view = mount();
    for (const banner of HOME_BANNERS) expect(screen.queryByAltText(banner.imageAlt)).toBeNull();
    if (kind === 'load') fireEvent.load(view.container.querySelector('img')!);
    else {
      tick(2999);
      for (const banner of HOME_BANNERS) expect(screen.queryByAltText(banner.imageAlt)).toBeNull();
      tick(1);
    }
    for (const banner of HOME_BANNERS) expect(screen.getByAltText(banner.imageAlt)).toBeInTheDocument();
  });

  it('cada lámina repite el diseño de la portada: recuadro, título en dos tonos, dos botones y dos datos', () => {
    mount();
    // Las láminas no activas van ocultas (aria-hidden) en escritorio: se buscan con hidden.
    const slides = carousel().querySelectorAll('[aria-roledescription="diapositiva"]');
    HOME_BANNERS.forEach((banner, i) => {
      const slide = slides[i + 1] as HTMLElement;
      const inSlide = within(slide);
      expect(inSlide.getByText(banner.eyebrow)).toBeInTheDocument();
      const accent = inSlide.getByText(banner.titleAccent, { selector: 'span' });
      expect(accent).toHaveClass('text-gradient-primary');
      expect(accent.parentElement).toHaveTextContent(banner.title);
      expect(inSlide.getByRole('link', { name: banner.cta.label, hidden: true })).toHaveAttribute('href', banner.cta.to);
      expect(inSlide.getByRole('link', { name: 'Cotizar proyecto', hidden: true })).toHaveAttribute('href', '/cotizador');
      expect(inSlide.getAllByRole('listitem', { hidden: true }).map(li => li.textContent)).toEqual(banner.highlights.map(h => h.text));
      // El filtro de la portada: velo (solo desde tableta) y tinte, sin anunciarse.
      expect(slide.querySelector('.home-banner-veil')).toHaveAttribute('aria-hidden', 'true');
    });
  });

  it('todas las láminas usan el mismo velo, que termina después del texto para que se vea el producto', () => {
    mount();
    const slides = carousel().querySelectorAll('[aria-roledescription="diapositiva"]');
    HOME_BANNERS.forEach((_, i) => {
      const veil = slides[i + 1].querySelector('.home-banner-veil') as HTMLElement;
      expect(veil.className).toBe('home-banner-veil absolute inset-0');
      expect(veil.getAttribute('style')).toBeNull();
    });
  });

  it('solo la ilustración DIALux queda centrada en alto; las fotos de producto van ancladas arriba', () => {
    mount();
    const centered = [...carousel().querySelectorAll('.home-banner-image--ilustracion')].map(el => el.getAttribute('data-banner-image'));
    expect(centered).toEqual(['estudio-dialux']);
    expect(HOME_BANNERS.filter(b => b.illustration).map(b => b.id)).toEqual(['estudio-dialux']);
  });
});
