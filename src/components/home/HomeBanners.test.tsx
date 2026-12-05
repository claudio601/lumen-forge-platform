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

  it('en escritorio chico pide la foto al ancho con que se dibuja, no al de la pantalla', () => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
    mount();
    // Alto mínimo de la lámina en escritorio (HomeBanners.css) × 2000/936 de la foto que la cubre.
    const css = readFileSync('src/components/home/HomeBanners.css', 'utf8');
    const minHeight = Number(css.match(/\.home-banner-slide \{[^}]*min-height: clamp\((\d+)px/)![1]);
    const drawn = Math.ceil(minHeight * 2000 / 936);
    expect(drawn).toBe(1453);
    const img = screen.getByAltText(HOME_BANNERS[0].imageAlt);
    expect(img.getAttribute('sizes')).toBe(`(min-width: 1024px) and (max-width: ${drawn - 1}px) and (hover: hover) and (pointer: fine) ${drawn}px, 100vw`);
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
