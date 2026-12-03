import { Link } from 'react-router-dom';
import { products } from '@/data/products';
import { productPath } from '@/lib/seo/routes';
import { fallbackToOriginal, jsImage, jsSrcSet } from '@/lib/jumpsellerImage';

/** Solo foto, nombre vigente y enlace: sin precio ni disponibilidad. */
export default function GuideProducts({ ids }: { ids: readonly number[] }) {
  const published = ids.flatMap(id => products.find(p => p.jumpseller_id === id) ?? []);
  if (!published.length) return null;
  return <div data-guide-products="" className="not-prose my-6 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
    {published.map(product => {
      const image = product.imageRefs?.[0] ?? product.image;
      return <Link key={product.id} to={productPath(product.id)} className="min-w-0 rounded-lg border bg-card p-4 text-card-foreground transition-colors hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
        <img src={jsImage(image, 320)} srcSet={jsSrcSet(image, [160, 320, 480])} sizes="(min-width: 1024px) 220px, (min-width: 640px) 340px, calc(100vw - 96px)" alt={product.name} loading="lazy" decoding="async" width={320} height={320} onError={fallbackToOriginal(image)} className="mx-auto mb-3 aspect-square w-full max-w-48 rounded-md bg-white object-contain" />
        <span className="block break-words text-sm font-semibold leading-relaxed">{product.name}</span>
      </Link>;
    })}
  </div>;
}
