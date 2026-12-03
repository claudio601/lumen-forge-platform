import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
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

});
