import { Link } from 'react-router-dom';
import { Building2, Factory, Store, HardHat, RadioTower, Trophy, ArrowRight } from 'lucide-react';
import { categoryPath } from '@/lib/seo/routes';

// Cada tarjeta lleva a su categoría (o al cotizador): decisión del dueño, 02-12-2026 (auditoría UX A-03).
export const SOLUTIONS = [
  { icon: Building2, title: 'Oficinas y corporativos', desc: 'Paneles, tubos y downlights para espacios de trabajo eficientes.', to: categoryPath('paneles-led') },
  { icon: Factory, title: 'Industrial y logístico', desc: 'Campanas de alta potencia y luminarias para plantas y bodegas.', to: categoryPath('campanas-led') },
  { icon: Store, title: 'Retail y comercio', desc: 'Focos a riel, dicroicas y soluciones de acento para exhibición.', to: categoryPath('focos-a-riel') },
  { icon: RadioTower, title: 'Alumbrado público y municipal', desc: 'Luminarias viales y peatonales para calles, plazas y pasajes.', to: categoryPath('alumbrado-publico') },
  { icon: Trophy, title: 'Recintos deportivos', desc: 'Proyectores LED para canchas, multicanchas y estadios.', to: categoryPath('proyectores-led') },
  { icon: HardHat, title: 'Proyectos y constructoras', desc: 'Cotización integral de iluminación con soporte técnico.', to: '/cotizador' },
] as const;

const SolutionsSection = () => (
  <section className="gradient-surface py-12">
    <div className="container">
      <h2 className="text-2xl font-bold mb-2">Soluciones para empresas</h2>
      <p className="text-muted-foreground mb-8">Iluminación profesional para cada tipo de proyecto</p>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {SOLUTIONS.map(({ icon: Icon, title, desc, to }) => (
          <Link
            key={title}
            to={to}
            className="group bg-card border rounded-xl p-6 hover:shadow-product hover:border-primary/40 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Icon className="h-8 w-8 text-primary mb-3" aria-hidden="true" />
            <h3 className="font-semibold mb-1 flex items-center gap-1">
              {title}
              <ArrowRight className="h-4 w-4 text-primary opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" aria-hidden="true" />
            </h3>
            <p className="text-sm text-muted-foreground">{desc}</p>
          </Link>
        ))}
      </div>
      <div className="text-center mt-8">
        <Link to="/cotizador" className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:gap-3 transition-all">
          Solicitar propuesta técnica <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  </section>
);

export default SolutionsSection;
