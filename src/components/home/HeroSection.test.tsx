import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { DS1_NOTICE } from '@/config/navigation';
import { HOME_BANNERS } from '@/config/homeBanners';
import HeroSection, { HERO_MOBILE_MEDIA, HERO_SIZES } from './HeroSection';

describe('Hero de la portada (auditoría UX SEO-08)', () => {
  it('la foto de fondo es un <img> en el HTML del servidor, con prioridad alta y en WebP', () => {
    const html = renderToString(<MemoryRouter><HeroSection /></MemoryRouter>);
    const img = html.match(/<img[^>]*>/)?.[0] ?? '';
    expect(img).toContain('fetchpriority="high"');
    expect(img).toContain('alt=""');
    expect(img).toContain(`sizes="${HERO_SIZES}"`);
    const widths = [...img.matchAll(/\.webp (\d+)w/g)].map(m => m[1]);
    expect(widths).toEqual(['1280', '2000']);
    expect(img).not.toContain('loading="lazy"');
    expect(html).not.toContain('hero-banner.png');
  });

  it('el teléfono recibe el recorte central a resolución completa, no una versión achicada', () => {
    const html = renderToString(<MemoryRouter><HeroSection /></MemoryRouter>);
    const picture = html.match(/<picture>([\s\S]*?)<\/picture>/)?.[1] ?? '';
    const source = picture.match(/<source[^>]*>/)?.[0] ?? '';
    expect(source).toContain(`media="${HERO_MOBILE_MEDIA}"`);
    expect(source).toMatch(/srcSet="[^"\s]*hero-movil[^"\s]*\.webp"/);
    // El <source> va antes del <img>: el navegador usa el primero que calza.
    expect(picture.indexOf('<source')).toBeLessThan(picture.indexOf('<img'));
  });

  it('conserva un h1 y una prioridad alta; entrega todos los textos y solo la foto de la ciudad', () => {
    const html = renderToString(<MemoryRouter><HeroSection /></MemoryRouter>);
    const root = document.createElement('div');
    root.innerHTML = html;
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.querySelectorAll('img')).toHaveLength(1);
    expect(root.querySelectorAll('[data-ds1-notice]')).toHaveLength(1);
    const notice = root.querySelector('[data-ds1-notice]')!;
    expect(notice).toHaveTextContent(DS1_NOTICE.label);
    expect(notice).toHaveTextContent(DS1_NOTICE.text);
    expect(notice.closest('[aria-roledescription="diapositiva"]')).toBeNull();
    expect(root.querySelectorAll('[aria-roledescription="diapositiva"]')).toHaveLength(6);
    expect(root.querySelectorAll('[fetchpriority]')).toHaveLength(1);
    expect(root.querySelector('img')).toHaveAttribute('fetchpriority', 'high');
    for (const [i, banner] of HOME_BANNERS.entries()) {
      expect(root.textContent).toContain(banner.title);
      expect(root.textContent).toContain(banner.text);
      const box = root.querySelector(`[data-banner-image="${banner.id}"]`)!;
      expect(box).not.toBeNull();
      expect(box.className).toContain('absolute inset-0');
      expect(box.childElementCount).toBe(0);
      const slide = box.closest('[role="group"]')!;
      expect(slide.querySelector('p')).toHaveTextContent(banner.title);
      expect(slide).not.toHaveClass('is-active');
      expect(root.querySelector(`[aria-label="Ir al banner ${i + 2} de 6"]`)).not.toBeNull();
    }
    const carousel = root.querySelector('[aria-roledescription="carrusel"]')!;
    expect(carousel).toHaveAttribute('aria-label', 'Destacados');
    expect(carousel.querySelector('button')).toHaveAttribute('aria-label', 'Pausar banners');
    expect(root.querySelector('[aria-label="Banner anterior"]')).not.toBeNull();
    expect(root.querySelector('[aria-label="Banner siguiente"]')).not.toBeNull();
    expect(html).toContain('motion-safe:animate-pulse');
  });
});
