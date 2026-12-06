// Botones de la portada (plan de banners, §6): cada clic se mide como portada_cta_click, con el
// destino y el lugar: `hero` en la lámina de la portada y en el aviso DS1, `banner_<id>` en las
// demás láminas. Todos los enlaces de las láminas y del aviso DS1 se miden: uno nuevo sin medir
// hace fallar la prueba. Las secciones de más abajo de la portada no usan este evento. trackHomeCta respeta el consentimiento (lo prueba src/lib/analytics.test.ts).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DS1_NOTICE } from '@/config/navigation';
import { HOME_BANNERS } from '@/config/homeBanners';
import HeroSection from './HeroSection';

vi.mock('@/lib/analytics', async importOriginal => ({ ...(await importOriginal<typeof import('@/lib/analytics')>()), trackHomeCta: vi.fn() }));
const { trackHomeCta } = await import('@/lib/analytics');

// jsdom no navega: los clics se quedan aquí (React Router ya los atendió)
const stay = (e: MouseEvent) => e.preventDefault();
beforeEach(() => {
  vi.mocked(trackHomeCta).mockClear();
  document.addEventListener('click', stay);
});
afterEach(() => document.removeEventListener('click', stay));

// matchMedia del setup: todas las consultas falsas (teléfono y tableta), sin láminas inertes.
const mount = () => render(<MemoryRouter><HeroSection /></MemoryRouter>);
const slide = (i: number) => screen.getByRole('group', { name: `${i} de ${HOME_BANNERS.length + 1}` });

describe('portada_cta_click', () => {
  it('la lámina de la portada y el aviso DS1: hero, con su destino', () => {
    mount();
    fireEvent.click(within(slide(1)).getByRole('link', { name: /Explorar catálogo/ }));
    fireEvent.click(within(slide(1)).getByRole('link', { name: /Cotizar proyecto/ }));
    const notice = document.querySelector('[data-ds1-notice] a')!;
    fireEvent.click(notice);
    expect(vi.mocked(trackHomeCta).mock.calls).toEqual([
      ['hero', '/catalogo'],
      ['hero', '/cotizador'],
      ['hero', DS1_NOTICE.to],
    ]);
  });

  it('cada lámina de producto o servicio: banner_<id>, en su botón y en «Cotizar proyecto»', () => {
    mount();
    HOME_BANNERS.forEach((banner, i) => {
      const group = slide(i + 2);
      vi.mocked(trackHomeCta).mockClear();
      fireEvent.click(within(group).getByRole('link', { name: new RegExp(banner.cta.label) }));
      fireEvent.click(within(group).getByRole('link', { name: /Cotizar proyecto/ }));
      expect(vi.mocked(trackHomeCta).mock.calls).toEqual([
        [`banner_${banner.id}`, banner.cta.to],
        [`banner_${banner.id}`, '/cotizador'],
      ]);
    });
  });

  it('todo enlace de la portada se mide una vez, con un lugar distinto por lámina', () => {
    const { container } = mount();
    const links = [...container.querySelectorAll('a')];
    // 2 botones por lámina y el aviso DS1
    expect(links).toHaveLength(2 * (HOME_BANNERS.length + 1) + 1);
    for (const link of links) fireEvent.click(link);
    const calls = vi.mocked(trackHomeCta).mock.calls;
    expect(calls).toHaveLength(links.length);
    // El destino medido es el del enlace
    expect(calls.map(([, to]) => to)).toEqual(links.map(a => a.getAttribute('href')));
    const places = new Set(calls.map(([place]) => place));
    expect(places.size).toBe(HOME_BANNERS.length + 1);
    // link_type: minúsculas, números y guiones, dentro del límite de GA4 (100 caracteres)
    for (const place of places) expect(place).toMatch(/^(hero|banner_[a-z0-9-]{1,90})$/);
  });

  it('los controles del carrusel no se miden', () => {
    // jsdom no trae scrollTo: los puntos llevan el track a su lámina en el teléfono
    const { container } = mount();
    (container.querySelector('.home-banner-track') as HTMLElement).scrollTo = () => {};
    for (const button of screen.getAllByRole('button')) fireEvent.click(button);
    expect(trackHomeCta).not.toHaveBeenCalled();
  });
});
