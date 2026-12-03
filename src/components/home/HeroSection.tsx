import { Link } from 'react-router-dom';
import { ArrowRight, FileText, Zap, Shield, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DS1_NOTICE } from '@/config/navigation';
import hero800 from '@/assets/hero/hero-800.webp';
import hero1280 from '@/assets/hero/hero-1280.webp';
import hero2000 from '@/assets/hero/hero-2000.webp';

// Foto de fondo como <img> (auditoría UX SEO-08): el navegador la encuentra en el HTML y la pide
// primero (fetchPriority), en WebP y del tamaño de la pantalla (13 KB en el teléfono, antes
// 141 KB como fondo CSS). Va por /assets, con hash y caché de un año.
export const HERO_SRCSET = `${hero800} 800w, ${hero1280} 1280w, ${hero2000} 2000w`;

const HeroSection = () => (
  <section className="relative overflow-hidden" style={{ minHeight: '540px' }}>
    <img
      src={hero1280}
      srcSet={HERO_SRCSET}
      sizes="100vw"
      alt=""
      width={2000}
      height={936}
      // React 18 solo pasa el atributo en minúsculas (fetchPriority da un aviso).
      {...({ fetchpriority: 'high' } as Record<string, string>)}
      className="absolute inset-0 h-full w-full object-cover object-center"
    />
    {/* Dark overlay left-heavy so text is readable */}
    <div className="absolute inset-0" style={{
      background: 'linear-gradient(90deg, rgba(5,2,20,0.92) 0%, rgba(10,5,30,0.80) 40%, rgba(10,5,30,0.30) 70%, rgba(10,5,30,0.10) 100%)'
    }} />
    {/* Subtle primary tint overlay */}
    <div className="absolute inset-0" style={{
      background: 'linear-gradient(135deg, hsl(var(--primary) / 0.25) 0%, transparent 60%)'
    }} />

    <div className="container relative h-full">
      <div className="flex items-center py-16 md:py-24" style={{ minHeight: '540px' }}>
        {/* Sin animación de entrada: en el HTML generado en el servidor el título quedaría
            invisible hasta que cargue el JavaScript (por eso ya no usa framer-motion). */}
        <div className="max-w-xl z-10">
          <div className="inline-flex items-center gap-2 bg-primary/20 border border-primary/30 text-primary-foreground/90 text-xs font-semibold px-3 py-1.5 rounded-full mb-6">
            <span className="h-1.5 w-1.5 bg-primary rounded-full animate-pulse" />
            Catálogo técnico · Asesoría especializada
          </div>

          <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold leading-tight mb-5 text-white">
            Iluminación LED profesional para{' '}
            <span className="text-gradient-primary">
              proyectos, empresas y hogar
            </span>
          </h1>

          <p className="text-base md:text-lg text-gray-300 mb-8 leading-relaxed">
            Catálogo técnico completo, despacho a todo Chile y asesoría especializada para tu proyecto de iluminación.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 mb-6">
            <Button asChild size="lg" className="gap-2 text-base px-8 h-12 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold">
              <Link to="/catalogo">
                Explorar catálogo <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" className="gap-2 text-base h-12 text-white font-semibold border border-primary/40 bg-white/10 hover:bg-white/20 backdrop-blur-md">
              <Link to="/cotizador">
                <FileText className="h-4 w-4" /> Cotizar proyecto
              </Link>
            </Button>
          </div>

          <Link
            to={DS1_NOTICE.to}
            className="group mb-8 flex items-start gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2.5 text-sm text-gray-200 backdrop-blur-sm transition-colors hover:border-primary/50 hover:bg-white/10"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              <strong className="font-semibold text-white">{DS1_NOTICE.label}</strong> {DS1_NOTICE.text}{' '}
              <span className="inline-flex items-center gap-1 font-semibold text-white underline underline-offset-2 group-hover:text-primary-foreground">
                {DS1_NOTICE.cta} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </span>
          </Link>

          <div className="flex flex-wrap gap-5">
            {[
              { icon: Shield, text: 'Garantía según ficha (mín. 6 meses)' },
              { icon: Zap, text: 'Despacho en hasta 2 días hábiles' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-1.5 text-gray-300 text-sm">
                <Icon className="h-3.5 w-3.5 text-primary" />
                {text}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  </section>
);

export default HeroSection;
