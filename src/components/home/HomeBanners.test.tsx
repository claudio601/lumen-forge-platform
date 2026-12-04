import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { renderToString } from 'react-dom/server';
import { BANNER_INTERVAL_MS, HOME_BANNERS } from '@/config/homeBanners';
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
const tick = (ms = BANNER_INTERVAL_MS) => act(() => vi.advanceTimersByTime(ms));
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
  it('avanza cada ocho segundos y vuelve a la primera lámina', () => {
    mount();
    current(1);
    expect(live()).toHaveAttribute('aria-live', 'off');
    tick(7999);
    current(1);
    tick(1);
    current(2);
    tick(BANNER_INTERVAL_MS * HOME_BANNERS.length); // da la vuelta completa
    current(1);
  });

  it('pausa temporalmente con el mouse y empieza un intervalo completo al salir', () => {
    mount();
    fireEvent.mouseEnter(carousel());
    tick(16000);
    current(1);
    expect(live()).toHaveAttribute('aria-live', 'polite');
    fireEvent.mouseLeave(carousel());
    tick();
    current(2);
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
    const pause = screen.getByRole('button', { name: 'Pausar banners' });
    fireEvent.focus(pause, { relatedTarget: null });
    fireEvent.blur(pause, { relatedTarget: document.body });
    tick(16000);
    current(1);
    expect(live()).toHaveAttribute('aria-live', 'polite');
    fireEvent.click(screen.getByRole('button', { name: 'Reanudar banners' }));
    tick();
    current(2);
  });

  it('un clic de pausa conserva la intención aunque antes entre el foco', () => {
    mount();
    const pause = screen.getByRole('button', { name: 'Pausar banners' });
    fireEvent.pointerDown(pause);
    fireEvent.focus(pause, { relatedTarget: null });
    fireEvent.click(pause, { detail: 1 }); // un clic real del mouse
    tick();
    current(1);
    expect(pause).toHaveAccessibleName('Reanudar banners');
  });

  it('con teclado ignora la intención de un clic que no terminó', () => {
    mount();
    const pause = screen.getByRole('button', { name: 'Pausar banners' });
    fireEvent.pointerDown(pause); // se apretó y se soltó fuera: no hubo click
    fireEvent.focus(pause, { relatedTarget: null }); // el foco pausa
    fireEvent.click(pause); // Enter: detail 0
    tick();
    current(2);
    expect(pause).toHaveAccessibleName('Pausar banners');
  });

  it('el foco en una lámina la pausa aunque antes se reanudara: nunca queda inert', () => {
    mount();
    const pause = screen.getByRole('button', { name: 'Pausar banners' });
    fireEvent.focus(pause, { relatedTarget: null });
    fireEvent.click(screen.getByRole('button', { name: 'Reanudar banners' }));
    const link = screen.getByRole('link', { name: /Explorar catálogo/ });
    fireEvent.focus(link, { relatedTarget: pause });
    tick(24000);
    current(1);
    expect(link.closest('[aria-roledescription="diapositiva"]')).not.toHaveAttribute('inert');
    expect(pause).toHaveAccessibleName('Reanudar banners');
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

  it('en escritorio chico pide la foto al ancho con que se dibuja (1453 px), no al de la pantalla', () => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
    mount();
    const img = screen.getByAltText(HOME_BANNERS[0].imageAlt);
    expect(img.getAttribute('sizes')).toBe('(min-width: 1024px) and (max-width: 1452px) and (hover: hover) and (pointer: fine) 1453px, 100vw');
    // 680 px de alto mínimo × 2000/936 de la foto.
    expect(Math.ceil(680 * 2000 / 936)).toBe(1453);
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
});
