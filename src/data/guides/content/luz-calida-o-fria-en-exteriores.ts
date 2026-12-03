// G4 · Texto aprobado por el dueño el 03-12-2026 (g4-v2.md, fuera del repo).
// Solo cambia el formato: enlaces tipados, tablas y oraciones condicionales por guía.

import type { GuideContent } from '../types';

const guide: GuideContent = {
  slug: 'luz-calida-o-fria-en-exteriores',
  answer: [
    [
      'Para exteriores conviene luz con menos proporción de azul, como la cálida (2700K) o la ámbar (2200K). La norma lumínica (D.S. N°1/2022) no usa un solo criterio: en fachadas, monumentos y fuentes fija la temperatura de color, y en calles, plazas, parques e industria, el contenido de luz azul. Así, la versión de cada luminaria depende de lo que vas a iluminar y de si tu proyecto está en un Área de Protección Especial.',
    ],
  ],
  sections: [
    {
      id: 'que-es-la-temperatura-de-color',
      title: 'Qué es la temperatura de color',
      blocks: [
        {
          type: 'p',
          content: [
            'Según el Ministerio del Medio Ambiente (MMA), la ', { b: 'temperatura de color' }, ' se refiere al color de la luz y se expresa en kelvin (K). El mismo ministerio explica que la luz natural también cambia durante el día: al atardecer es más cálida y hacia el mediodía, más azulada. El D.S. N°1/2022 define la temperatura de color correlacionada como un valor en kelvin que sirve para diferenciar las luminarias cálidas (valores bajos) de las frías (valores altos).',
          ],
        },
        {
          type: 'p',
          content: [
            'El MMA indica que los LED más comercializados emiten luz blanco azulada. Además, describe la «LED cálida» como una luz blanca con menos proporción de luz azul, y la «LED ámbar» como una luz anaranjada que prácticamente no emite luz blanco azulada. Son descripciones generales, sin una temperatura en kelvin: no describen una versión de un producto.',
          ],
        },
        { type: 'figure', figure: 'temperatura-color', alt: 'Escala de 1600K a 5000K: tonos ámbar, cálida, neutra y fría de eLIGHTS.', caption: 'Temperaturas de color y nombres de tono de eLIGHTS.' },
        { type: 'p', content: ['La tabla usa los nombres de tono de eLIGHTS, que no son una clasificación de la norma ni del MMA:'] },
        {
          type: 'table',
          head: ['Tono', 'Temperatura de color', 'Alumbrado ornamental con luz blanca (D.S. N°1/2022, art. 6)'],
          rows: [
            [['Ámbar'], ['2200K (y 1600K en un modelo solar)'], ['Dentro del tope en todo Chile, también en las Áreas de Protección Especial']],
            [['Cálida'], ['2700K'], ['Dentro del tope fuera de las Áreas de Protección Especial; sobre el tope dentro de ellas']],
            [['Neutra'], ['4000K'], ['Sobre el tope en todo Chile']],
            [['Fría'], ['5000K o más'], ['Sobre el tope en todo Chile']],
          ],
        },
        {
          type: 'p',
          content: [
            'En el catálogo también hay versiones cálidas de 3000K. Con luz blanca, toda versión de más de 2.700 K queda sobre el tope del alumbrado ornamental en todo Chile.',
          ],
        },
        {
          type: 'p',
          content: [
            {
              ifGuide: 'norma-luminica-ds-1-2022',
              parts: [
                'En calles, veredas, plazas, parques e industria, ',
                { text: 'la norma lumínica', to: { guide: 'norma-luminica-ds-1-2022' } },
                ' no fija kelvin: lo explicamos más abajo.',
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'por-que-la-luz-azul-importa-de-noche',
      title: 'Por qué la luz azul importa de noche',
      blocks: [
        {
          type: 'p',
          content: [
            'El objetivo de la norma lumínica (D.S. N°1/2022) es controlar las emisiones del alumbrado de exteriores para prevenir la contaminación por luminosidad artificial, y así proteger la calidad astronómica de los cielos nocturnos, la salud de las personas y la biodiversidad. El MMA, además, recomienda promover el cuidado de los «cielos oscuros».',
          ],
        },
        {
          type: 'p',
          content: [
            'Según el MMA, la luz blanco azulada es la que más altera la conducta de las especies de vida nocturna y dificulta la observación astronómica. Las lámparas que emiten más luz azul producen mayor resplandor en el cielo nocturno que las que emiten más en el rojo.',
          ],
        },
        {
          type: 'callout',
          tone: 'consejo',
          content: [
            'Según el MMA, para un espacio exterior conviene elegir la luz menos dañina para el medio ambiente, con menos proporción de azul. También según el MMA, la luz blanco azulada de los LED más comercializados es la que se difunde con mayor eficacia en la atmósfera, por lo que contamina más.',
          ],
        },
        {
          type: 'p',
          content: [
            'Lo que llamamos «', { b: 'contenido de luz azul' }, '» es, en el D.S. N°1/2022, la radiancia espectral entre 380 y 499 nanómetros (nm), comparada con la de todo el rango visible, de 380 a 780 nm. En las Áreas de Protección Especial rige la exigencia más estricta, y en el resto del país, una menos estricta.',
          ],
        },
        { type: 'figure', figure: 'espectro-visible', alt: 'Rango visible de 380 a 780 nm, con la banda azul de 380 a 499 nm marcada.', caption: 'La banda azul dentro del rango visible.' },
      ],
    },
    {
      id: 'que-exige-la-norma-luminica-segun-el-lugar',
      title: 'Qué exige la norma lumínica según el lugar',
      blocks: [
        {
          type: 'p',
          content: [
            'La norma lumínica exige cosas distintas según el tipo de alumbrado: en el peatonal, el vehicular y el industrial limita el contenido de luz azul y la luz sobre la horizontal; en el ornamental, la temperatura de color. También fija niveles máximos de luz para el alumbrado vehicular, peatonal e industrial.',
          ],
        },
        { type: 'p', content: ['La norma clasifica el alumbrado por lo que ilumina, no por el nombre de la luminaria:'] },
        {
          type: 'list',
          items: [
            [{ b: 'Peatonal:' }, ' vías peatonales, parques y jardines, en general con soportes de 3 a 5 m.'],
            [{ b: 'Vehicular:' }, ' autopistas, carreteras y vías urbanas.'],
            [{ b: 'Industrial:' }, ' áreas donde se hacen tareas productivas, extractivas o manufactureras.'],
            [{ b: 'Ornamental y decorativo:' }, ' fachadas de edificios y monumentos, estatuas, murallas, fuentes y similares.'],
          ],
        },
        {
          type: 'callout',
          tone: 'dato',
          content: [
            'Por eso cuenta lo que ilumina cada luminaria: un farol que ilumina una plaza o un jardín es alumbrado peatonal, aunque se vea decorativo; si ilumina una fachada, un monumento o una fuente, es ornamental.',
          ],
        },
        {
          type: 'p',
          content: [
            {
              ifGuide: 'norma-luminica-ds-1-2022',
              parts: [
                'Desde cuándo se exige en cada zona, y cuáles son las Áreas de Protección Especial, lo explica ',
                { text: 'la guía de la norma lumínica', to: { guide: 'norma-luminica-ds-1-2022' } },
                '. ',
              ],
            },
            'Las Áreas de Protección Especial no son regiones completas: el MMA publica cuáles son en luminica.mma.gob.cl.',
          ],
        },
      ],
      subsections: [
        {
          title: 'Calles, veredas, plazas, parques y patios industriales',
          blocks: [
            {
              type: 'p',
              content: [
                'El contenido de luz azul no puede superar el 1 % en las Áreas de Protección Especial ni el 7 % en el resto del país, y la luminaria no puede emitir luz sobre la horizontal.',
              ],
            },
            {
              type: 'p',
              content: [
                'El artículo 5 del D.S. N°1/2022 no fija un tope en kelvin. Por eso, en calles, plazas, parques e industria el tono no basta: lo que acredita una versión es su certificado.',
              ],
            },
            {
              type: 'p',
              content: [
                'La norma rige en exteriores, incluidos los techados sin muros: las luminarias de un galpón industrial con techo y sin muros también son alumbrado exterior. En las áreas de trabajo exteriores donde no hay faena, la luz se apaga o se reduce al menos a la mitad.',
              ],
            },
          ],
        },
        {
          title: 'Fachadas, monumentos y fuentes: el alumbrado ornamental',
          blocks: [
            {
              type: 'p',
              content: [
                'Temperatura de color de hasta 2.700 K, o de 2.200 K en las Áreas de Protección Especial, sin luz hacia el cielo y apagado entre las 00:00 y las 07:00, salvo eventos autorizados.',
              ],
            },
            {
              type: 'p',
              content: [
                'Los topes de temperatura de color rigen cuando se usa luz blanca. Con luces multicolor, en las Áreas de Protección Especial se debe evitar el azul.',
              ],
            },
          ],
        },
        {
          title: 'El exterior de una casa particular',
          blocks: [
            {
              type: 'p',
              content: [
                'Según el MMA, la norma lumínica no regula el alumbrado exterior de las casas particulares. Para cualquier espacio exterior, el MMA recomienda luz con menos proporción de azul.',
              ],
            },
          ],
        },
      ],
      outdoor: true,
    },
    {
      id: 'como-elegir-la-temperatura-de-color-en-tu-proyecto',
      title: 'Cómo elegir la temperatura de color en tu proyecto',
      blocks: [
        {
          type: 'callout',
          tone: 'consejo',
          content: [
            'Primero define qué vas a iluminar y si tu proyecto está en un Área de Protección Especial; después, elige la versión de cada luminaria.',
          ],
        },
        {
          type: 'table',
          head: ['Lugar', 'Qué fija la norma lumínica', 'Qué definir antes de cotizar'],
          rows: [
            [
              ['Calles, veredas, plazas, parques y jardines'],
              ['El contenido de luz azul según la zona, y nada de luz sobre la horizontal; no fija kelvin'],
              ['Si el proyecto está en un Área de Protección Especial, y la versión exacta de cada luminaria'],
            ],
            [
              ['Patios y áreas de trabajo industriales, incluidos los techados sin muros'],
              ['Lo mismo que en las calles; además, donde no hay faena, la luz se apaga o se reduce al menos a la mitad'],
              ['La zona, la versión exacta de cada luminaria y el horario de faena'],
            ],
            [
              ['Fachadas, monumentos, estatuas, murallas y fuentes'],
              [
                'Con luz blanca, hasta 2.700 K, o 2.200 K en las Áreas de Protección Especial; sin luz hacia el cielo; apagado de 00:00 a 07:00, salvo eventos autorizados',
              ],
              ['Ámbar de 2200K en un Área de Protección Especial; ámbar de 2200K o cálida de 2700K en el resto del país'],
            ],
            [
              ['Exterior de una casa particular'],
              ['Según el MMA, la norma lumínica no regula este alumbrado'],
              ['El MMA recomienda, en exteriores, luz con menos proporción de azul'],
            ],
          ],
        },
        { type: 'p', content: ['Ejemplos del catálogo para exterior:'] },
        {
          type: 'list',
          items: [
            [
              { text: 'Alumbrado público BESTLED 60W', to: { products: [2301101] } },
              ': 60 W, 9.167 lm, IP66 e IK08, para calles y vías; para exterior, conviene en sus versiones ámbar de 2200K y cálida de 2700K. Está en la categoría ',
              { text: 'alumbrado público', to: { category: 'alumbrado-publico' } },
              '.',
            ],
            [
              { text: 'Farol LED Island 60W', to: { products: [2767982] } },
              ': 60 W, 9.000 lm, IP66 e IK08, apertura de 120°, sobre poste; su ficha lo propone para plazas, paseos, condominios y jardines; para exterior, conviene en sus versiones ámbar de 2200K y cálida de 2700K. Está en la categoría ',
              { text: 'iluminación exterior', to: { category: 'iluminacion-exterior' } },
              '. Su nombre en el catálogo dice “ornamental”, pero si ilumina una plaza o un jardín, para la norma lumínica es alumbrado peatonal.',
            ],
          ],
        },
        { type: 'products', products: [2301101, 2767982] },
        {
          type: 'p',
          content: [
            'Cuando una luminaria debe tener certificado, lo emite un organismo de certificación con las mediciones de un laboratorio, ambos autorizados por la Superintendencia de Electricidad y Combustibles (SEC), antes de que la luminaria se venda e instale. Revisa que cubra la versión exacta que vas a comprar, con su temperatura de color: en una misma línea, unas versiones pueden tenerlo y otras no.',
            {
              ifGuide: 'como-verificar-certificado-norma-luminica',
              parts: [
                ' Para revisarlo paso a paso, lee ',
                { text: 'cómo verificar el certificado de una luminaria', to: { guide: 'como-verificar-certificado-norma-luminica' } },
                '.',
              ],
            },
          ],
        },
        {
          type: 'p',
          content: ['¿Necesitas el D.S. N°1/2022? Te asesoramos: escríbenos a ', { text: 'ventas@elights.cl', to: { mail: {} } }, '.'],
        },
        {
          type: 'p',
          content: [
            'Revisa las versiones ámbar (2200K) y cálida (2700K) en ',
            { text: 'alumbrado público', to: { category: 'alumbrado-publico' } },
            ' o ',
            { text: 'solicita una propuesta técnica', to: { route: '/cotizador' } },
            '.',
          ],
        },
        { type: 'p', content: ['El cumplimiento del proyecto depende también del diseño y de la instalación.'] },
      ],
      outdoor: true,
    },
    {
      id: 'lo-que-vemos-en-elights',
      title: 'Lo que vemos en eLIGHTS',
      blocks: [
        {
          type: 'list',
          items: [
            [
              'Te recomendamos definir con precisión, antes de cotizar, si tu proyecto necesita luz ámbar o luz cálida. Con el D.S. N°1/2022, la respuesta depende de dos datos: qué vas a iluminar y si el proyecto está en un Área de Protección Especial. Los criterios están en «Qué exige la norma lumínica según el lugar» y en la tabla de «Cómo elegir la temperatura de color en tu proyecto».',
            ],
            [
              'Para exteriores, la mayoría de nuestros clientes nos pide luz cálida, de 2700K o 3000K. Antes de cotizar revisamos el uso: si es alumbrado ornamental, la de 3000K queda sobre el tope de la norma, y en un Área de Protección Especial la que corresponde es la ámbar.',
            ],
          ],
        },
        {
          type: 'p',
          content: ['Si tu proyecto no tiene una especificación clara, te orientamos en ', { text: 'ventas@elights.cl', to: { mail: {} } }, '.'],
        },
      ],
    },
  ],
  finalBox: {
    title: 'Solicita una propuesta técnica',
    text: 'Cuéntanos qué vas a iluminar, en qué comuna está el proyecto y qué temperatura de color buscas, y te ayudamos a elegir la versión de cada luminaria.',
    button: { label: 'Solicitar propuesta técnica', route: '/cotizador' },
  },
  sources: [
    {
      label: 'D.S. N°1/2022, «Establece norma de emisión de luminosidad artificial generada por alumbrados de exteriores» — Ministerio del Medio Ambiente (Biblioteca del Congreso Nacional)',
      url: 'https://www.bcn.cl/leychile/navegar?i=1197027',
      reviewed: '03-12-2026',
    },
    {
      label: '«Preguntas frecuentes» — Ministerio del Medio Ambiente',
      url: 'https://luminica.mma.gob.cl/preguntas-frecuentes/',
      reviewed: '03-12-2026',
    },
    {
      label: '«Conceptos básicos» — Ministerio del Medio Ambiente',
      url: 'https://luminica.mma.gob.cl/conceptos-basicos/',
      reviewed: '03-12-2026',
    },
    {
      label: '«¿Qué es la contaminación lumínica?» — Ministerio del Medio Ambiente',
      url: 'https://luminica.mma.gob.cl/que-es-la-contaminacion-luminica/',
      reviewed: '03-12-2026',
    },
    { label: '«Fuentes de emisión» — Ministerio del Medio Ambiente', url: 'https://luminica.mma.gob.cl/fuentes/', reviewed: '03-12-2026' },
    {
      label: '«Recomendaciones» — Ministerio del Medio Ambiente',
      url: 'https://luminica.mma.gob.cl/recomendaciones/',
      reviewed: '03-12-2026',
    },
    {
      label: '«Áreas de Protección Especial» — Ministerio del Medio Ambiente',
      url: 'https://luminica.mma.gob.cl/areas-de-proteccion-especial/',
      reviewed: '03-12-2026',
    },
  ],
  sourcesReviewed: '03-12-2026',
  history: [{ date: '03-12-2026', change: 'publicación de la guía.' }],
  related: [
    {
      guide: 'norma-luminica-ds-1-2022',
      title: 'Guía de la norma lumínica',
      text: 'explica las zonas, los plazos de vigencia y cómo identificar las Áreas de Protección Especial.',
    },
    {
      guide: 'como-verificar-certificado-norma-luminica',
      title: 'Cómo verificar el certificado de una luminaria',
      text: 'indica qué revisar en el certificado antes de comprar e instalar.',
    },
  ],
};

export default guide;
