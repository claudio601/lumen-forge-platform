import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import HeroSection from './HeroSection';

describe('Hero de la portada (auditoría UX SEO-08)', () => {
  it('la foto de fondo es un <img> en el HTML del servidor, con prioridad alta y tres tamaños en WebP', () => {
    const html = renderToString(<MemoryRouter><HeroSection /></MemoryRouter>);
    const img = html.match(/<img[^>]*>/)?.[0] ?? '';
    expect(img).toContain('fetchpriority="high"');
    expect(img).toContain('alt=""');
    expect(img).toContain('sizes="100vw"');
    const widths = [...img.matchAll(/\.webp (\d+)w/g)].map(m => m[1]);
    expect(widths).toEqual(['800', '1280', '2000']);
    expect(img).not.toContain('loading="lazy"');
    expect(html).not.toContain('hero-banner.png');
  });

});
