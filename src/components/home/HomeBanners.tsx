import { useEffect, useRef, useState, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { BANNER_INTERVAL_MS, HOME_BANNERS, HOME_BANNERS_ROTATE } from '@/config/homeBanners';

// La misma consulta se usa en las variantes CSS. Nunca decide la distribución en JS.
const DESKTOP_QUERY = '(min-width: 1024px) and (hover: hover) and (pointer: fine)';
const MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const controlClass = 'inline-flex min-h-8 min-w-8 items-center justify-center rounded-full border border-white/30 text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

export default function HomeBanners({ heroImageRef }: { heroImageRef: RefObject<HTMLImageElement> }) {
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
    const timer = window.setInterval(() => setActive(i => (i + 1) % HOME_BANNERS.length), BANNER_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [rotating]);

  const select = (index: number) => {
    setManualStopped(true);
    setActive(index);
    if (!desktop) {
      const track = trackRef.current;
      const card = track?.children[index] as HTMLElement | undefined;
      if (track && card) track.scrollTo({ left: card.offsetLeft - (track.children[0] as HTMLElement).offsetLeft, behavior: 'auto' });
    }
  };

  return (
    <div
      ref={rootRef}
      role="region"
      aria-roledescription="carrusel"
      aria-label="Destacados"
      className="pb-8 [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:absolute [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:bottom-10 [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:right-4 [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:w-[380px] [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:pb-0"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setUserPaused(true);
      }}
    >
      {/* Primero en el orden de Tab; CSS lo coloca después de las tarjetas. */}
      <div className="flex flex-col rounded-2xl border border-white/20 bg-slate-950/90 p-3 text-white shadow-xl backdrop-blur-md">
        <div className="order-2 mt-3 flex items-center justify-between gap-2">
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
            <button type="button" aria-label="Banner anterior" className={`${controlClass} hidden [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:inline-flex`} onClick={() => select((active + HOME_BANNERS.length - 1) % HOME_BANNERS.length)}>‹</button>
            {HOME_BANNERS.map((banner, i) => (
              <button key={banner.id} type="button" aria-label={`Ir al banner ${i + 1} de ${HOME_BANNERS.length}`} aria-current={i === active ? 'true' : undefined} className={controlClass} onClick={() => select(i)}>
                <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${i === active ? 'bg-primary' : 'bg-white/40'}`} />
              </button>
            ))}
            <button type="button" aria-label="Banner siguiente" className={`${controlClass} hidden [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:inline-flex`} onClick={() => select((active + 1) % HOME_BANNERS.length)}>›</button>
          </div>
        </div>
        <div
          ref={trackRef}
          aria-live={rotating ? 'off' : 'polite'}
          aria-atomic="false"
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:grid [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:gap-0 [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:overflow-visible"
          onTouchStart={() => setManualStopped(true)}
          onScroll={event => {
            if (desktop) return;
            setManualStopped(true);
            const track = event.currentTarget;
            const first = track.children[0] as HTMLElement;
            const index = Array.from(track.children).reduce((best, card, i) =>
              Math.abs((card as HTMLElement).offsetLeft - first.offsetLeft - track.scrollLeft) <
              Math.abs((track.children[best] as HTMLElement).offsetLeft - first.offsetLeft - track.scrollLeft) ? i : best, 0);
            setActive(index);
          }}
        >
          {HOME_BANNERS.map((banner, i) => (
            <div
              key={banner.id}
              role="group"
              aria-roledescription="diapositiva"
              aria-label={`${i + 1} de ${HOME_BANNERS.length}`}
              aria-hidden={desktop && i !== active ? true : undefined}
              {...(desktop && i !== active ? { inert: '' } as Record<string, string> : {})}
              className={`w-[88%] shrink-0 snap-start [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:col-start-1 [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:row-start-1 [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:w-full [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:transition-[opacity,visibility] [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:duration-500 motion-reduce:!transition-none ${i === active ? '[@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:visible [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:opacity-100' : '[@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:invisible [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:opacity-0'}`}
            >
              <div className="mb-3 flex items-center gap-3">
                <div data-banner-image={banner.id} className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white">
                  {(i === 0 || imagesReady) && (banner.image ? (
                    <img src={banner.image} alt={banner.imageAlt} width={80} height={80} className="h-full w-full object-contain" />
                  ) : (
                    <svg role="img" aria-label={banner.imageAlt} viewBox="0 0 80 80" className="h-full w-full bg-slate-950 text-primary">
                      <path d="M8 8H72V72H8Z" fill="none" stroke="currentColor" strokeWidth="2" />
                      <g fill="none" stroke="currentColor">
                        <path d="M13 25C13 10 67 10 67 25V55C67 70 13 70 13 55Z" opacity=".4" />
                        <ellipse cx="40" cy="40" rx="22" ry="25" opacity=".7" />
                        <ellipse cx="40" cy="40" rx="13" ry="17" />
                      </g>
                      <g fill="white"><circle cx="25" cy="26" r="3" /><circle cx="55" cy="26" r="3" /><circle cx="40" cy="54" r="3" /></g>
                    </svg>
                  ))}
                </div>
                <p className="text-base font-semibold leading-snug">{banner.title}</p>
              </div>
              <p className="mb-3 text-sm leading-relaxed text-gray-200">{banner.text}</p>
              <Link to={banner.cta.to} className="inline-flex min-h-9 items-center text-sm font-semibold text-white underline underline-offset-4 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{banner.cta.label}</Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
