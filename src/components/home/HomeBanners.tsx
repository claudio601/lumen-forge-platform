import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import './HomeBanners.css';
import { Link } from 'react-router-dom';
import { BANNER_INTERVAL_MS, HOME_BANNERS, HOME_BANNERS_ROTATE } from '@/config/homeBanners';

// La misma consulta se usa en las variantes CSS. Nunca decide la distribución en JS.
const DESKTOP_QUERY = '(min-width: 1024px) and (hover: hover) and (pointer: fine)';
const MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const SLIDE_COUNT = HOME_BANNERS.length + 1;
const controlClass = 'inline-flex min-h-8 min-w-8 items-center justify-center rounded-full border border-white/30 text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

export default function HomeBanners({ heroImageRef, firstSlide }: { heroImageRef: RefObject<HTMLImageElement>; firstSlide: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const pauseIntent = useRef<boolean | null>(null);
  const [active, setActive] = useState(0);
  const [desktop, setDesktop] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [manualStopped, setManualStopped] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(true);
  const [onScreen, setOnScreen] = useState(true);
  const [imagesReady, setImagesReady] = useState(false);
  const rotating = HOME_BANNERS_ROTATE && desktop && !reducedMotion && !userPaused &&
    !manualStopped && !hovered && visible && onScreen;

  useEffect(() => {
    const screen = window.matchMedia(DESKTOP_QUERY);
    const motion = window.matchMedia(MOTION_QUERY);
    const updateScreen = () => setDesktop(screen.matches);
    const updateMotion = () => {
      setReducedMotion(motion.matches);
      if (motion.matches) setUserPaused(true);
    };
    const updateVisibility = () => setVisible(!document.hidden);
    updateScreen();
    updateMotion();
    updateVisibility();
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
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    const hero = rootRef.current?.closest('section');
    if (hero) observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setInterval(() => setActive(i => (i + 1) % SLIDE_COUNT), BANNER_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [rotating]);

  const select = (index: number) => {
    setManualStopped(true);
    setActive(index);
    if (!desktop) {
      const track = trackRef.current;
      const slide = track?.children[index] as HTMLElement | undefined;
      if (track && slide) track.scrollTo({ left: slide.offsetLeft - (track.children[0] as HTMLElement).offsetLeft, behavior: 'auto' });
    }
  };

  return (
    <div
      ref={rootRef}
      role="region"
      aria-roledescription="carrusel"
      aria-label="Destacados"
      className="home-banners"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setUserPaused(true);
      }}
    >
      {/* Primero en el orden de Tab; CSS lo coloca después de las láminas. */}

      <div className="home-banner-controls flex items-center justify-center gap-3 border-t border-white/10 bg-slate-950 px-4 py-3 text-white">
        <button
          type="button"
          className={`${controlClass} hidden px-3 text-xs [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:inline-flex`}
          aria-label={userPaused || reducedMotion || manualStopped || !HOME_BANNERS_ROTATE ? 'Reanudar banners' : 'Pausar banners'}
          disabled={manualStopped || reducedMotion || !HOME_BANNERS_ROTATE}
          onPointerDown={() => { pauseIntent.current = !userPaused; }}
          onClick={() => {
            setUserPaused(pauseIntent.current ?? !userPaused);
            pauseIntent.current = null;
          }}
        >
          {userPaused || reducedMotion || manualStopped || !HOME_BANNERS_ROTATE ? 'Reanudar banners' : 'Pausar banners'}
        </button>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Banner anterior" className={`${controlClass} hidden [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:inline-flex`} onClick={() => select((active + SLIDE_COUNT - 1) % SLIDE_COUNT)}>‹</button>
          {Array.from({ length: SLIDE_COUNT }, (_, i) => (
            <button key={i} type="button" aria-label={`Ir al banner ${i + 1} de ${SLIDE_COUNT}`} aria-current={i === active ? 'true' : undefined} className={controlClass} onClick={() => select(i)}>
              <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${i === active ? 'bg-primary' : 'bg-white/40'}`} />
            </button>
          ))}
          <button type="button" aria-label="Banner siguiente" className={`${controlClass} hidden [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:inline-flex`} onClick={() => select((active + 1) % SLIDE_COUNT)}>›</button>
        </div>
      </div>
      <div
        ref={trackRef}
        aria-live={rotating ? 'off' : 'polite'}
        aria-atomic="false"
        className="home-banner-track"
        onTouchStart={() => setManualStopped(true)}
        onScroll={event => {
          if (desktop) return;
          setManualStopped(true);
          const track = event.currentTarget;
          const first = track.children[0] as HTMLElement;
          const index = Array.from(track.children).reduce((best, slide, i) =>
            Math.abs((slide as HTMLElement).offsetLeft - first.offsetLeft - track.scrollLeft) <
            Math.abs((track.children[best] as HTMLElement).offsetLeft - first.offsetLeft - track.scrollLeft) ? i : best, 0);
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
              <div data-banner-image={banner.id} className="home-banner-image absolute inset-0">
                {imagesReady && (
                  <picture>
                    <source media="(max-width: 767px)" srcSet={banner.imageMobile} width={520} height={936} />
                    <img src={banner.image} srcSet={`${banner.image1280} 1280w, ${banner.image} 2000w`} sizes="100vw" alt={banner.imageAlt} width={2000} height={936} className="absolute inset-0 h-full w-full object-cover" />
                  </picture>
                )}
              </div>
              <div className="home-banner-content container relative flex h-full items-center">
                <div className="max-w-xl">
                  <p className="mb-5 text-3xl font-bold leading-tight text-white md:text-4xl lg:text-5xl">{banner.title}</p>
                  <p className="mb-8 text-base leading-relaxed text-gray-300 md:text-lg">{banner.text}</p>
                  <Link to={banner.cta.to} className="inline-flex min-h-12 items-center justify-center rounded-md bg-primary px-8 text-base font-semibold text-white hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">{banner.cta.label}</Link>
                </div>
              </div>
            </> : firstSlide}
          </div>
        ))}
      </div>
    </div>
  );
}
