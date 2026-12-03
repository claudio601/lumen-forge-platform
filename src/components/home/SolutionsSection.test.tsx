import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SolutionsSection, { SOLUTIONS } from './SolutionsSection';
import { categories } from '@/data/catalog/categories.config';
import { categoryPath } from '@/lib/seo/routes';

describe('Soluciones para empresas (portada)', () => {
  it('cada tarjeta es un enlace a su categoría o al cotizador (decisión del dueño, 02-12-2026)', () => {
    render(<MemoryRouter><SolutionsSection /></MemoryRouter>);
    const expected: Record<string, string> = {
      'Oficinas y corporativos': '/catalogo/paneles-led',
      'Industrial y logístico': '/catalogo/campanas-led',
      'Retail y comercio': '/catalogo/focos-a-riel',
      'Alumbrado público y municipal': '/catalogo/alumbrado-publico',
      'Recintos deportivos': '/catalogo/proyectores-led',
      'Proyectos y constructoras': '/cotizador',
    };
    expect(SOLUTIONS).toHaveLength(6);
    for (const [title, href] of Object.entries(expected)) {
      const link = screen.getByRole('link', { name: new RegExp(`^${title}`) });
      expect(link.getAttribute('href'), title).toBe(href);
    }
  });

  it('los destinos de categoría existen en el sitio', () => {
    const valid = new Set(categories.map(c => categoryPath(c.slug)));
    for (const s of SOLUTIONS) {
      if (s.to.startsWith('/catalogo/')) expect(valid.has(s.to), s.to).toBe(true);
    }
  });
});
