import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import './HomeBanners.css';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, Cpu, FileText, Shield, Sun, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { trackHomeCta } from '@/lib/analytics';
import { BANNER_INTERVAL_MS, COVER_INTERVAL_MS, HOME_BANNERS, HOME_BANNERS_ROTATE, type BannerHighlightIcon } from '@/config/homeBanners';

// La misma consulta se usa en las variantes CSS. Nunca decide la distribución en JS.
const DESKTOP_QUERY = '(min-width: 1024px) and (hover: hover) and (pointer: fine)';
const MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const SLIDE_COUNT = HOME_BANNERS.length + 1;
const HIGHLIGHT_ICONS: Record<BannerHighlightIcon, LucideIcon> = { shield: Shield, cpu: Cpu, clock: Clock, file: FileText, check: CheckCircle2, sun: Sun };
// Desde 768 px la foto cubre la lámina, de alto clamp(min(680px, max(480px, 35vw + 202px)), 46.8vw,
// 820px) con letra de 16 px (HomeBanners.css), y se dibuja a ese alto × 2000/936: 1026 px hasta 794 px
// de ancho (480 de alto), 74,8vw + 432 px hasta 1365 y 1453 px (680 de alto) hasta 1452. Después, al
// ancho de la pantalla. En el teléfono manda la foto vertical (<source>). Lo usan las láminas y la
// portada (HERO_SIZES, en HeroSection).
// Va en em y rem, como el CSS: en sizes se miden con la letra del navegador, así que con la letra
// agrandada pide lo que se dibuja (49,625em = 794 px, 64,125rem = 1026 px y 27rem = 432 px con 16 px).
// Con la letra agrandada, el escritorio ancho empieza en 85,375em y no en 1366 px (HomeBanners.css): hasta
// 85,37em (el último ancho antes, como 1365 px antes de 1366) sigue 74,8vw + 27rem, y hasta 90,8125em la
// foto mide 42,5rem de alto (90,8125rem de ancho). Con 16 px o menos esas dos entradas no cambian nada en
// anchos enteros (1365 y 1453 px); con zoom (un ancho fraccionario), entre 1365 y 1366 px la ilustración
// pide lo que se dibuja (100vw, antes 1453 px). Con la letra del navegador bajo
// 12,74 px, antes de 1365 px el alto deja de seguir a 35vw + 12,625rem (llega al tope de 42,5rem) y la
// foto termina dibujándose al ancho de la pantalla, que desde 107,14em supera 74,8vw + 27rem: desde
// 107,15em pide 100vw. Con 16 px serían 1714 px: nunca se aplica.
export const COVER_SIZES = '(max-width: 49.625em) 64.125rem, (min-width: 107.15em) and (max-width: 1365px) 100vw, (max-width: 1365px) calc(74.8vw + 27rem), (max-width: 85.37em) calc(74.8vw + 27rem), (max-width: 90.8125em) 90.8125rem, (max-width: 1452px) 1453px, 100vw';
// Respaldo de letra agrandada en tableta angosta (HomeBanners.css). Con 16 px nunca se aplica (de 768 px
// a 767 px). Ahí la foto de una lámina va entera, al ancho de la lámina.
export const NARROW_TABLET_MEDIA = '(min-width: 768px) and (max-width: 47.9375em)';
const BANNER_SIZES = `${NARROW_TABLET_MEDIA} 100vw, ${COVER_SIZES}`;
// La ilustración DIALux va entera (contain) hasta 1365 px (85,37em con la letra agrandada): se dibuja al
// ancho de la lámina. Después, como las fotos.
const ILLUSTRATION_SIZES = '(max-width: 1365px) 100vw, (max-width: 85.37em) 100vw, (max-width: 90.8125em) 90.8125rem, (max-width: 1452px) 1453px, 100vw';
// Blanco, no el morado de la marca: sobre el fondo oscuro el morado no llega a 3:1.
const controlClass = 'inline-flex min-h-8 min-w-8 items-center justify-center rounded-full border border-white/30 text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

/** Lámina más cercana al desplazamiento del track (teléfono y tableta). */
function slideAtScroll(track: HTMLElement) {
  const first = track.children[0] as HTMLElement;
  const distance = (i: number) => Math.abs((track.children[i] as HTMLElement).offsetLeft - first.offsetLeft - track.scrollLeft);
  return Array.from(track.children).reduce((best, _, i) => distance(i) < distance(best) ? i : best, 0);
}

function scrollToSlide(track: HTMLElement | null, index: number) {
  const slide = track?.children[index] as HTMLElement | undefined;
  if (track && slide) track.scrollTo({ left: slide.offsetLeft - (track.children[0] as HTMLElement).offsetLeft, behavior: 'auto' });
}

export default function HomeBanners({ heroImageRef, firstSlide, heading }: {
  heroImageRef: RefObject<HTMLImageElement>;
  firstSlide: ReactNode;
  /** Texto del h1 de la portada (está en la primera lámina). */
  heading: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const pauseRef = useRef<HTMLButtonElement>(null);
  // El foco entró desde fuera directo al botón de pausa (la primera parada de Tab) y no se pulsó.
  const enteredOnPause = useRef(false);
  const wasDesktop = useRef(false);
  const [active, setActive] = useState(0);
  const [desktop, setDesktop] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [manualStopped, setManualStopped] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [touching, setTouching] = useState(false);
  const [visible, setVisible] = useState(true);
  const [onScreen, setOnScreen] = useState(true);
  const [imagesReady, setImagesReady] = useState(false);
  const rotating = HOME_BANNERS_ROTATE && desktop && !reducedMotion && !userPaused &&
    !manualStopped && !hovered && !touching && visible && onScreen;

  useEffect(() => {
    const screen = window.matchMedia(DESKTOP_QUERY);
    const motion = window.matchMedia(MOTION_QUERY);
    const updateScreen = () => {
      // Al pasar a escritorio, la lámina con el foco pasa a ser la activa (y se pausa) en el mismo
      // render: si no, quedaría inert con el foco adentro y el foco caería a <body>.
      const track = trackRef.current;
      const slide = screen.matches && track ? (document.activeElement as Element | null)?.closest('.home-banner-slide') : null;
      const index = slide && track ? Array.from(track.children).indexOf(slide) : -1;
      if (index >= 0) {
        setActive(index);
        setUserPaused(true);
      }
      setDesktop(screen.matches);
    };
    const updateMotion = () => {
      setReducedMotion(motion.matches);
      if (motion.matches) setUserPaused(true);
    };
    const updateVisibility = () => setVisible(!document.hidden);
    updateScreen();
    updateMotion();
    updateVisibility();
    // Lo que el visitante hizo antes de hidratar: deslizar el track o enfocar un enlace.
    const track = trackRef.current;
    if (!screen.matches && track && track.scrollLeft > 0) setActive(slideAtScroll(track));
    const focused = document.activeElement;
    enteredOnPause.current = focused === pauseRef.current;
    if (focused !== pauseRef.current && rootRef.current?.contains(focused)) setUserPaused(true);
    // El puntero ya estaba sobre el hero antes de hidratar: su entrada no llegó a React.
    try {
      if (rootRef.current?.matches(':hover')) setHovered(true);
    } catch { /* navegador sin :hover en matches */ }
    screen.addEventListener('change', updateScreen);
    motion.addEventListener('change', updateMotion);
    document.addEventListener('visibilitychange', updateVisibility);
    return () => {
      screen.removeEventListener('change', updateScreen);
      motion.removeEventListener('change', updateMotion);
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);

  useEffect(() => {
    const image = heroImageRef.current;
    if (image?.complete) {
      setImagesReady(true);
      return;
    }
    const ready = () => setImagesReady(true);
    image?.addEventListener('load', ready);
    const deadline = window.setTimeout(ready, 3000);
    return () => {
      image?.removeEventListener('load', ready);
      window.clearTimeout(deadline);
    };
  }, [heroImageRef]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => setOnScreen(entries[entries.length - 1].isIntersecting));
    const hero = rootRef.current?.closest('section');
    if (hero) observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  // Un plazo por lámina: la portada (la primera) dura más que las demás. Pausar y reanudar, o
  // cambiar de lámina, empieza el plazo completo de la lámina que queda a la vista.
  useEffect(() => {
    if (!rotating) return;
    const timer = window.setTimeout(
      () => setActive(i => (i + 1) % SLIDE_COUNT),
      active === 0 ? COVER_INTERVAL_MS : BANNER_INTERVAL_MS,
    );
    return () => window.clearTimeout(timer);
  }, [rotating, active]);

  // Al pasar de escritorio a teléfono (ventana que se achica), el track muestra la lámina activa.
  useEffect(() => {
    if (wasDesktop.current && !desktop) scrollToSlide(trackRef.current, active);
    wasDesktop.current = desktop;
  }, [desktop, active]);

  const select = (index: number) => {
    setManualStopped(true);
    setActive(index);
    if (!desktop) scrollToSlide(trackRef.current, index);
  };

  return (
    <div
      ref={rootRef}
      role="region"
      aria-roledescription="carrusel"
      aria-label="Destacados"
      className="home-banners"
      // Solo el mouse pausa al pasar por encima: un toque en un portátil táctil genera un
      // mouseover de compatibilidad sin mouseleave, y la pausa quedaría pegada.
      onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(true); }}
      onPointerMove={event => { if (event.pointerType === 'mouse' && !hovered) setHovered(true); }}
      onPointerLeave={event => { if (event.pointerType === 'mouse') setHovered(false); }}
      // Con el dedo apoyado (portátil táctil en escritorio) no rota: el clic cae en la lámina tocada.
      onPointerDown={event => { if (event.pointerType === 'touch') setTouching(true); }}
      onPointerUp={event => { if (event.pointerType === 'touch') setTouching(false); }}
      onPointerCancel={event => { if (event.pointerType === 'touch') setTouching(false); }}
      onFocusCapture={event => {
        // Pausa al enfocar algo de una lámina (así la lámina con el foco nunca pasa a inert y el foco
        // no cae a <body>, aunque antes se haya pulsado «Reanudar») y al entrar desde fuera. El botón
        // de pausa no pausa al recibir el foco: con lector de pantalla o control por voz el foco y el
        // clic llegan juntos, y el clic desharía la pausa. Si se entró con Tab a ese botón y se sigue
        // sin pulsarlo, pausa en el control siguiente.
        const fromOutside = !event.currentTarget.contains(event.relatedTarget as Node | null);
        if ((event.target as Node) === pauseRef.current) {
          enteredOnPause.current = fromOutside;
          return;
        }
        if (fromOutside || enteredOnPause.current || trackRef.current?.contains(event.target as Node)) setUserPaused(true);
        enteredOnPause.current = false;
      }}
    >
      {/* La primera lámina, con el h1, queda aria-hidden mientras se ve otra: el lector de
          pantalla conserva el h1 de la página. Solo después de hidratar (desktop nace en false),
          así el HTML estático tiene un único h1, visible. */}
      {desktop && active !== 0 && <h1 className="sr-only">{heading}</h1>}
      {/* Primero en el orden de Tab; CSS lo coloca después de las láminas. */}

      <div className="home-banner-controls flex items-center justify-center gap-3 border-t border-white/10 bg-slate-950 px-4 py-3 text-white">
        <button
          ref={pauseRef}
          type="button"
          className={`${controlClass} hidden px-3 text-xs [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:inline-flex`}
          aria-label={userPaused || reducedMotion || manualStopped || !HOME_BANNERS_ROTATE ? 'Reanudar banners' : 'Pausar banners'}
          disabled={manualStopped || reducedMotion || !HOME_BANNERS_ROTATE}
          onClick={() => {
            enteredOnPause.current = false;
            setUserPaused(paused => !paused);
          }}
        >
          {userPaused || reducedMotion || manualStopped || !HOME_BANNERS_ROTATE ? 'Reanudar banners' : 'Pausar banners'}
        </button>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Banner anterior" className={`${controlClass} hidden [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:inline-flex`} onClick={() => select((active + SLIDE_COUNT - 1) % SLIDE_COUNT)}>‹</button>
          {Array.from({ length: SLIDE_COUNT }, (_, i) => (
            <button key={i} type="button" aria-label={`Ir al banner ${i + 1} de ${SLIDE_COUNT}`} aria-current={i === active ? 'true' : undefined} className={controlClass} onClick={() => select(i)}>
              <span aria-hidden="true" className={`h-1.5 rounded-full ${i === active ? 'w-4 bg-white' : 'w-1.5 bg-white/40'}`} />
            </button>
          ))}
          <button type="button" aria-label="Banner siguiente" className={`${controlClass} hidden [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:inline-flex`} onClick={() => select((active + 1) % SLIDE_COUNT)}>›</button>
        </div>
      </div>
      <div
        ref={trackRef}
        // Solo en escritorio y sin rotar, donde cambiar de lámina cambia lo que se expone. En
        // teléfono todas las láminas están expuestas: con «polite», el lector leería los alt de las
        // fotos al insertarse después de hidratar.
        aria-live={desktop && !rotating ? 'polite' : 'off'}
        aria-atomic="false"
        className="home-banner-track"
        // En escritorio el track no se desliza: un toque (portátil táctil) no es navegación.
        onTouchStart={() => { if (!desktop) setManualStopped(true); }}
        onScroll={event => {
          if (desktop) return;
          // Solo un desplazamiento a otra lámina es del visitante: el del paso de escritorio a
          // teléfono (efecto de arriba) cae justo en la activa y no detiene la rotación.
          const index = slideAtScroll(event.currentTarget);
          if (index === active) return;
          setManualStopped(true);
          setActive(index);
        }}
      >
        {[null, ...HOME_BANNERS].map((banner, i) => (
          <div
            key={banner?.id ?? 'portada'}
            role="group"
            aria-roledescription="diapositiva"
            aria-label={`${i + 1} de ${SLIDE_COUNT}`}
            aria-hidden={desktop && i !== active ? true : undefined}
            {...(desktop && i !== active ? { inert: '' } as Record<string, string> : {})}
            className={`home-banner-slide ${i === active ? 'is-active' : ''}`}
          >
            {banner ? <>
              <div
                data-banner-image={banner.id}
                className={`home-banner-image${banner.illustration ? ' home-banner-image--ilustracion' : ''} absolute inset-0`}
                // Va en el HTML prerenderizado: el encuadre lo decide CSS antes de hidratar.
                style={{ '--product-right': banner.product.right } as CSSProperties}
              >
                {imagesReady && (
                  <picture>
                    <source media="(max-width: 767.98px)" srcSet={banner.imageMobile} width={520} height={936} />
                    <img src={banner.image} srcSet={`${banner.image1280} 1280w, ${banner.image} 2000w`} sizes={banner.illustration ? ILLUSTRATION_SIZES : BANNER_SIZES} alt={banner.imageAlt} width={2000} height={936} className="absolute inset-0 h-full w-full object-cover" />
                  </picture>
                )}
              </div>
              {/* El filtro de la portada (HeroSection): velo oscuro a la izquierda, donde va el texto
                  (HomeBanners.css: termina antes del producto), y un tinte de la marca en diagonal. En el
                  teléfono, solo el tinte: la foto va arriba y el texto abajo, sobre el azul. */}
              <div aria-hidden="true" className="home-banner-veil absolute inset-0" />
              <div aria-hidden="true" className="absolute inset-0" style={{
                background: 'linear-gradient(135deg, hsl(var(--primary) / 0.25) 0%, transparent 60%)',
              }} />
              <div className="home-banner-content container relative flex h-full items-center">
                <div className="max-w-xl">
                  <div className="home-banner-eyebrow mb-6 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/20 px-3 py-1.5 text-xs font-semibold text-primary-foreground/90">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary motion-safe:animate-pulse" aria-hidden="true" />
                    {banner.eyebrow}
                  </div>
                  <p className="home-banner-title mb-5 text-3xl font-bold leading-tight text-white">
                    {banner.title.slice(0, banner.title.length - banner.titleAccent.length).trimEnd()}{' '}
                    <span className="text-gradient-primary">{banner.titleAccent}</span>
                  </p>
                  <p className="mb-8 text-base leading-relaxed text-gray-300 md:text-lg">{banner.text}</p>
                  <div className="home-banner-actions mb-6 flex flex-col gap-3 sm:flex-row">
                    <Button asChild size="lg" className="h-12 gap-2 bg-primary px-8 text-base font-semibold text-primary-foreground hover:bg-primary/90">
                      <Link to={banner.cta.to} onClick={() => trackHomeCta(`banner_${banner.id}`, banner.cta.to)}>{banner.cta.label} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
                    </Button>
                    <Button asChild size="lg" className="h-12 gap-2 border border-primary/40 bg-white/10 text-base font-semibold text-white backdrop-blur-md hover:bg-white/20">
                      <Link to="/cotizador" onClick={() => trackHomeCta(`banner_${banner.id}`, '/cotizador')}><FileText className="h-4 w-4" aria-hidden="true" /> Cotizar proyecto</Link>
                    </Button>
                  </div>
                  <ul className="flex flex-wrap gap-5">
                    {banner.highlights.map(({ icon, text }) => {
                      const Icon = HIGHLIGHT_ICONS[icon];
                      return (
                        <li key={text} className="flex items-center gap-1.5 text-sm text-gray-300">
                          <Icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          {text}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </> : firstSlide}
          </div>
        ))}
      </div>
    </div>
  );
}
