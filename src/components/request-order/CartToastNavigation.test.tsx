// Avisos reales de Sonner: las acciones navegan dentro del router y conservan los carros.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { Toaster, toast } from 'sonner';
import { AppProvider, useApp } from '@/context/AppContext';
import { RequestCartProvider, useRequestCart } from '@/context/RequestCartContext';
import { TooltipProvider } from '@/components/ui/tooltip';
import ProductCard from '@/components/catalog/ProductCard';
import ProductDetail from '@/pages/ProductDetail';
import { products } from '@/data/products';
import { hasVariantChoice, variantLabel } from '@/lib/variants';
import { sendEvent } from '@/lib/analytics';
import RequestOrderButton from './RequestOrderButton';

vi.mock('@/lib/analytics', () => ({ sendEvent: vi.fn() }));

const simple = products.find(p => !hasVariantChoice(p))!;
const bestled = products.find(p => p.id === 'alumbrado-publico-bestled-150w-ip66-ik08')!;
const chosen = bestled.variants![0];
const item = {
  productId: simple.id, jumpsellerId: simple.jumpseller_id, sku: simple.sku,
  name: simple.name, unitPrice: simple.price, url: `/producto/${simple.id}`, attributes: {},
};

function CartState() {
  const { items } = useRequestCart();
  const { quoteCart } = useApp();
  return <output data-testid="cart-state">{JSON.stringify({ items, quoteCart })}</output>;
}
const state = () => JSON.parse(screen.getByTestId('cart-state').textContent!);

function renderFlow(element: React.ReactElement, path = '/') {
  return render(
    <HelmetProvider><TooltipProvider><AppProvider><RequestCartProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={element} />
          <Route path="/producto/:id" element={element} />
          <Route path="/solicitar-pedido" element={<p>Destino de solicitud</p>} />
          <Route path="/cotizacion" element={<p>Destino de cotización</p>} />
        </Routes>
        <CartState />
        <Toaster duration={Infinity} />
      </MemoryRouter>
    </RequestCartProvider></AppProvider></TooltipProvider></HelmetProvider>,
  );
}

beforeEach(() => {
  sessionStorage.clear();
  vi.clearAllMocks();
});
afterEach(() => { act(() => { toast.dismiss(); }); });

describe('acciones de los avisos sin recargar', () => {
  it.each(['card', 'pdp'] as const)('Ver solicitud (%s) navega y no suma request_cart_view', async variant => {
    renderFlow(<RequestOrderButton item={item} quantity={3} variant={variant} />);
    fireEvent.click(screen.getByRole('button', { name: variant === 'card' ? 'Solicitar' : 'Solicitar pedido' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Ver solicitud' }));
    expect(await screen.findByText('Destino de solicitud')).toBeInTheDocument();
    expect(state().items).toEqual([expect.objectContaining({ productId: simple.id, quantity: 3, unitPrice: simple.price })]);
    expect(sendEvent).toHaveBeenCalledWith('request_cart_add', expect.any(Object));
    expect(vi.mocked(sendEvent).mock.calls.map(([event]) => event)).not.toContain('request_cart_view');
  });

  it('Ver cotización desde tarjeta conserva el producto y navega', async () => {
    renderFlow(<ProductCard product={simple} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cotizar' }));
    expect(await screen.findByText('Agregado a cotización')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Ver cotización' }));
    expect(await screen.findByText('Destino de cotización')).toBeInTheDocument();
    expect(state().quoteCart).toEqual([expect.objectContaining({ product: expect.objectContaining({ id: simple.id }), quantity: 1 })]);
  });

  it.each([false, true])('Ver cotización desde ficha (variante: %s) conserva cantidad y selección', async withVariant => {
    const product = withVariant ? bestled : simple;
    const query = withVariant ? `?variante=${chosen.id}` : '';
    renderFlow(<ProductDetail />, `/producto/${product.id}${query}`);
    const ctas = screen.getByRole('button', { name: 'Solicitar pedido' }).parentElement!;
    const button = within(ctas).getByRole('button', { name: 'Cotizar' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.change(screen.getByRole('spinbutton', { name: /Cantidad/ }), { target: { value: '3' } });
    fireEvent.click(button);
    expect(await screen.findByText('Agregado a cotización')).toBeInTheDocument();
    if (withVariant) expect(await screen.findByText(`${product.name} – ${variantLabel(product, chosen)}`)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Ver cotización' }));
    expect(await screen.findByText('Destino de cotización')).toBeInTheDocument();
    expect(state().quoteCart).toEqual([expect.objectContaining({
      product: expect.objectContaining({ id: product.id }), quantity: 3,
      ...(withVariant ? { variantId: chosen.id, variantLabel: variantLabel(product, chosen), unitPrice: chosen.price } : {}),
    })]);
  });
});
