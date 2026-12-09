import { useEffect, useState } from 'react';
import { Clock, Zap } from 'lucide-react';
import { serviceNotice } from '@/config/business';

/**
 * Barra violeta sobre el encabezado.
 *
 * En el teléfono (bajo md) va en 1 línea de exactamente 28 px (h-7, sin saltos): el encabezado
 * es sticky con top -28 px, así que la barra sale de la pantalla al bajar y solo queda fijo
 * el resto (auditoría UX, A-02). Si cambia su alto, cambiar también -top-7 en Header.tsx.
 * Desde md, la barra de siempre, fija con el encabezado.
 *
 * Con un aviso temporal (serviceNotice en src/config/business.ts), la barra lo muestra en vez de
 * su texto. El primer render no depende de la fecha (lo exige la hidratación): si el aviso ya
 * venció, el efecto vuelve al texto de siempre.
 */
const TopInfoBar = () => {
  const [notice, setNotice] = useState(serviceNotice);
  useEffect(() => {
    if (notice && Date.now() >= Date.parse(notice.until)) setNotice(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const Icon = notice ? Clock : Zap;

  return (
    <div
      className="gradient-primary text-primary-foreground h-7 md:h-auto flex items-center md:block md:py-2 px-4 text-center text-xs md:text-sm font-medium overflow-hidden"
      data-service-notice={notice ? '' : undefined}
    >
      <div className="container flex items-center justify-center gap-2 min-w-0">
        <Icon className="hidden md:block h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="md:hidden truncate">{notice ? notice.short : 'Cotización formal · Despacho a todo Chile'}</span>
        <span className="hidden md:inline">
          {notice ? notice.long : 'Atención empresas, instaladores y proyectos — Cotización formal y despacho a todo Chile'}
        </span>
        <Icon className="hidden md:block h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </div>
    </div>
  );
};

export default TopInfoBar;
