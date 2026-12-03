// G2 · Texto aprobado por el dueño el 03-12-2026 (g2-v2.md, fuera del repo).
// Solo cambia el formato: enlaces tipados, tablas y oraciones condicionales por guía.

import type { GuideContent } from '../types';

const guide: GuideContent = {
  slug: 'cuantos-lux-necesita-una-bodega',
  answer: [
    [
      'El D.S. N°594 fija 150 lux como mínimo de la iluminación promedio en pasillos y bodegas. Si dentro del recinto realizas tareas más exigentes, el mismo decreto pide niveles superiores según la actividad. La cantidad de luminarias depende de sus lúmenes, la altura de montaje, la superficie y la suciedad del recinto: se estima con un cálculo y se confirma con un estudio lumínico.',
    ],
  ],
  sections: [
    {
      id: 'lux-lumenes-y-watts-que-mide-cada-uno',
      title: 'Lux, lúmenes y watts: qué mide cada uno',
      blocks: [
        { type: 'figure', figure: 'lux-lumenes-watts', alt: 'La luminaria emite lúmenes; la superficie recibe lux; el consumo eléctrico se mide en watts.', caption: 'Lúmenes, lux y watts miden cosas distintas.' },
        {
          type: 'p',
          content: [
            'El ', { b: 'lumen' }, ' mide el ', { b: 'flujo luminoso' }, ', la luz que emite la fuente. El ', { b: 'lux' }, ' mide la ', { b: 'iluminancia' }, ', es decir, los lúmenes por metro cuadrado: 1 lux es la iluminación de una superficie de 1 m² que recibe 1 lumen. Los ', { b: 'watts' }, ' miden la potencia eléctrica que consume la luminaria, y los ', { b: 'lúmenes por watt (lm/W)' }, ', que el Instituto de Salud Pública (ISP) llama «rendimiento lumínico», son sus lúmenes divididos por esos watts.',
          ],
        },
      ],
      subsections: [
        {
          title: 'Por qué los watts no bastan',
          blocks: [
            { type: 'p', content: ['Tres campanas de 200 W pueden entregar flujos luminosos muy distintos:'] },
            {
              type: 'table',
              head: ['Campana', 'Lúmenes', 'Lúmenes por watt'],
              rows: [
                [[{ text: 'Campana LED UFO NF3 200W', to: { products: [4122737] } }], ['30.000 lm'], ['150 lm/W']],
                [[{ text: 'Campana LED UFO NF7 200W', to: { products: [33610052] } }], ['24.000 lm'], ['120 lm/W']],
                [[{ text: 'Campana LED UFO NF6 200W', to: { products: [16068999] } }], ['22.000 lm'], ['110 lm/W']],
              ],
            },
            { type: 'products', products: [4122737, 33610052, 16068999] },
            {
              type: 'p',
              content: [
                'Con la misma potencia de 200 W, la NF3 da 30.000 lm y la NF6, 22.000 lm: un 36 % más de luz (30.000 ÷ 22.000 = 1,36). La ',
                { text: 'Campana LED UFO NF3 150W', to: { products: [4122715] } },
                ', de 22.500 lm, da un poco más de luz que la NF6 de 200 W, con 50 W menos.',
              ],
            },
            { type: 'products', products: [4122715] },
            {
              type: 'p',
              content: [
                {
                  ifGuide: 'antes-de-cotizar-un-proyecto-led',
                  parts: [
                    'Si estás preparando un proyecto completo, lee ',
                    { text: 'antes de cotizar un proyecto de iluminación LED', to: { guide: 'antes-de-cotizar-un-proyecto-led' } },
                    '.',
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'lo-que-exige-el-d-s-n594',
      title: 'Lo que exige el D.S. N°594',
      blocks: [
        {
          type: 'p',
          content: [
            'El artículo 103 del D.S. N°594 pide iluminar con luz natural o artificial todo lugar de trabajo, salvo las faenas mineras subterráneas o similares, según la faena o actividad que se realiza en él. Para pasillos y bodegas, su tabla fija 150 lux: son «el valor mínimo de la iluminación promedio», un piso para el promedio y no un mínimo en cada punto. Se miden sobre el plano de trabajo o, en la iluminación general, a 80 cm del suelo.',
          ],
        },
        {
          type: 'p',
          content: [
            'El instructivo del ISP pide definir la iluminancia de referencia mínima según el tipo de tarea que se mide. Si en una zona de la bodega se hace una tarea de otra fila de la tabla, revisa el nivel de esa fila. Estas son 4 de sus filas; la tabla completa está en el artículo 103 del D.S. N°594, en la Biblioteca del Congreso Nacional:',
          ],
        },
        {
          type: 'table',
          head: ['Lux promedio mínimo', 'Tarea o lugar'],
          rows: [
            [
              ['150 lux'],
              [
                'Pasillos, bodegas, salas de descanso, comedores y servicios higiénicos; trabajos que no exigen distinguir detalles finos o donde hay suficiente contraste.',
              ],
            ],
            [
              ['300 lux'],
              ['Trabajo prolongado con un requerimiento moderado sobre la visión; trabajo mecánico con cierta distinción de detalles.'],
            ],
            [
              ['500 lux'],
              ['Trabajo con pocos contrastes; lectura continuada de letra pequeña; trabajo mecánico que exige distinguir detalles finos.'],
            ],
            [['1.000 lux'], ['Revisión prolija de artículos; corte y trazado; costura.']],
          ],
        },
        { type: 'p', content: ['Si se necesitan más de 1.000 lux, la iluminación general se complementa con luz localizada.'] },
      ],
      subsections: [
        {
          title: 'Cómo se mide',
          blocks: [
            {
              type: 'p',
              content: ['El instructivo del ISP para evaluar el cumplimiento del D.S. N°594 mide así un recinto amplio, como un galpón:'],
            },
            {
              type: 'list',
              items: [
                [
                  'Calcula el índice del local: k = largo × ancho ÷ [h × (largo + ancho)], donde h es la distancia vertical entre el centro de la fuente de luz y el plano de trabajo. k se redondea al entero superior.',
                ],
                [
                  'Mide en al menos (k + 2)² puntos, en el centro de cada cuadro de una grilla y a 80 cm del suelo, y compara los promedios con el artículo 103. En la bodega del ejemplo de más abajo, k = 1,67 se redondea a 2: son al menos (2 + 2)² = 16 puntos.',
                ],
                [
                  'El promedio vale solo si todas las lecturas están dentro de ±20 % de él; si no, se agregan puntos o se mide por sectores. Para la iluminación general, el ISP recomienda además una uniformidad de 0,8 (iluminancia mínima dividida por la media).',
                ],
              ],
            },
            { type: 'figure', figure: 'malla-medicion', alt: 'Grilla de 4 × 4, con un punto de medición en el centro de cada cuadro.', caption: 'Ejemplo con k = 2: (2 + 2)² = 16 puntos.' },
            {
              type: 'p',
              content: [
                'Según la Dirección del Trabajo, si la luz de un lugar de trabajo parece insuficiente, se puede pedir a la autoridad sanitaria que haga las mediciones. El empleador debe proteger la vida y la salud de los trabajadores (artículo 184 del Código del Trabajo), y eso incluye contar con la luz necesaria para las labores.',
              ],
            },
          ],
        },
        {
          title: 'Otra tabla que vas a encontrar: la de la SEC',
          blocks: [
            {
              type: 'p',
              content: [
                'El Pliego Técnico Normativo RIC N°10 de la Superintendencia de Electricidad y Combustibles (SEC) pide determinar el nivel de iluminación mínimo de los locales comerciales e industriales con su tabla del anexo 10.1, basada en la norma europea UNE-EN 12464-1. Su anexo de criterios de diseño (10.2) aclara que no fija los requisitos de iluminación para la seguridad y salud de los trabajadores, que pueden estar en la legislación nacional. Son dos exigencias distintas que pueden aplicar a la misma bodega: como lugar de trabajo, el piso es de 150 lux, y para el proyecto eléctrico la tabla de la SEC puede pedir otro nivel según la zona y la tarea.',
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'de-los-lux-a-la-cantidad-de-luminarias-un-calculo-aproximado',
      title: 'De los lux a la cantidad de luminarias: un cálculo aproximado',
      blocks: [
        {
          type: 'p',
          content: [
            'El método de los lúmenes, que explica el manual de la Universitat Politècnica de Catalunya (UPC), calcula la iluminancia media en servicio de un local con alumbrado general. Es práctico cuando no se necesita mucha precisión:',
          ],
        },
        { type: 'callout', tone: 'dato', content: ['N = (E × A) ÷ (Φ × CU × FM), redondeado hacia arriba.'] },
        {
          type: 'list',
          items: [
            [{ b: 'N' }, ': número de luminarias.'],
            [{ b: 'E' }, ': lux que se exigen (150 en una bodega, según el D.S. N°594).'],
            [{ b: 'A' }, ': superficie del recinto en m².'],
            [{ b: 'Φ' }, ': lúmenes de cada luminaria, tomados de su ficha.'],
            [
              { b: 'CU' },
              ': factor de utilización, la parte de la luz que llega al plano de trabajo. Lo entrega el fabricante en tablas: depende de la luminaria, de los colores del techo, las paredes y el suelo, y del índice del local k, que se calcula con la fórmula del ISP de más arriba (h hasta el plano de trabajo) y va de 1 a 10.',
            ],
            [
              { b: 'FM' },
              ': factor de mantenimiento según la suciedad del ambiente y la frecuencia de limpieza; con limpieza anual, 0,8 en un ambiente limpio y 0,6 en uno sucio.',
            ],
          ],
        },
      ],
      subsections: [
        {
          title: 'Ejemplo: una bodega de 30 × 20 m con campanas a 8 m',
          blocks: [
            { type: 'p', content: ['Este ejemplo es solo una aproximación, no el proyecto de una bodega real. Supuestos:'] },
            {
              type: 'list',
              items: [
                ['Bodega cerrada, con muros, de 30 × 20 m (600 m²) y hasta 10 m de alto, sin tareas que pidan más de 150 lux.'],
                ['Campanas colgadas a 8 m del suelo; la luz se mide a 0,80 m, así que h = 7,2 m.'],
                ['Índice del local: k = (30 × 20) ÷ [7,2 × (30 + 20)] = 1,67.'],
                [
                  'Factor de utilización supuesto: CU = 0,75. Las fichas no traen la tabla del fabricante. En el ejercicio de la UPC, en una nave con k = 4,2 y techo y paredes que no reflejan, fue de 0,58 a 0,92 según la luminaria.',
                ],
                ['Factor de mantenimiento: 0,8 en una bodega limpia y 0,6 en una con polvo, con limpieza anual.'],
                [
                  'Campanas de haz abierto: la NF6 200W tiene 120° de apertura; la ficha de la NF3 200W no informa su apertura, así que en ella es un supuesto.',
                ],
                ['Separación máxima entre campanas, con la regla general: 1,5 × 7,2 = 10,8 m, y la mitad hasta los muros.'],
              ],
            },
            { type: 'figure', figure: 'bodega-corte', alt: 'Campanas a 8 m, plano de medición a 0,80 m y h = 7,2 m; separación máxima aproximada de 10,8 m.', caption: 'Alturas y separación máxima del ejemplo de la bodega.' },
            { type: 'p', content: ['Cálculo:'] },
            {
              type: 'list',
              items: [
                ['Luz que debe llegar al plano de trabajo: 150 lux × 600 m² = 90.000 lm.'],
                ['Bodega limpia: 90.000 ÷ (0,75 × 0,8) = 150.000 lm instalados.'],
                ['Bodega con polvo: 90.000 ÷ (0,75 × 0,6) = 200.000 lm instalados.'],
              ],
            },
            { type: 'p', content: ['Cantidad de campanas, potencia total y lux promedio que resultan:'] },
            {
              type: 'table',
              head: ['', 'Campana NF3 200W (30.000 lm)', 'Campana NF6 200W (22.000 lm)'],
              rows: [
                [
                  ['Bodega limpia (FM 0,8)'],
                  ['6 campanas, en 2 filas de 3 · 1.200 W · unos 180 lux'],
                  ['8 campanas, en 2 filas de 4 · 1.600 W · unos 176 lux'],
                ],
                [
                  ['Bodega con polvo (FM 0,6)'],
                  ['8 campanas, en 2 filas de 4 · 1.600 W · unos 180 lux'],
                  ['10 campanas, en 2 filas de 5 · 2.000 W · unos 165 lux'],
                ],
              ],
            },
            { type: 'p', content: ['Notas del ejemplo:'] },
            {
              type: 'list',
              items: [
                [
                  'Con la NF3 en la bodega limpia, la fórmula da 5 campanas, pero 5 no se pueden repartir en filas sin pasar la separación máxima: hacen falta 6, en 2 filas de 3, a 10 m entre sí y a 5 m de los muros.',
                ],
                [
                  'Con la NF3 en la bodega con polvo y con la NF6 en la bodega limpia, la fórmula da 7 campanas: 7 no se reparten en 2 filas iguales, y hacen falta 8, en 2 filas de 4.',
                ],
                ['Si la tabla de la luminaria pide una separación menor que la regla general, hacen falta más campanas.'],
                ['Los lux de la tabla son la comprobación: campanas × lúmenes × 0,75 × FM ÷ 600 m².'],
                ['Con la misma potencia por campana, los lúmenes cambian la cantidad de campanas y la potencia total.'],
              ],
            },
            { type: 'figure', figure: 'bodega-planta', alt: 'Bodega de 30 × 20 m: 2 filas de 3 campanas NF3, a 10 m entre sí y a 5 m de los muros.', caption: 'Distribución del ejemplo con NF3 en una bodega limpia.' },
            { type: 'callout', tone: 'importante', content: ['Recuerda: es una aproximación, no el proyecto de tu bodega.'] },
          ],
        },
        {
          title: 'Por qué es solo una aproximación',
          blocks: [
            {
              type: 'list',
              items: [
                [
                  { b: 'Solo da el valor medio' },
                  ': para conocer la luz en puntos concretos o cómo se reparte, se usa el método del punto por punto o un software de cálculo.',
                ],
                [
                  { b: 'El CU cambia según la luminaria' },
                  ': en un ejercicio de la UPC con una nave industrial y tres luminarias industriales suspendidas, el CU fue de 0,58, 0,92 y 0,73 según la luminaria, y la separación máxima la fijaba su tabla entre 0,7 y 1,1 veces la altura sobre el plano de trabajo, menos que la regla general.',
                ],
                [
                  { b: 'Separación según altura' },
                  ': la regla general pide máximo 1,5 veces h en locales de 6 a 10 m con haz abierto, y 1,2 veces h sobre 10 m con haz cerrado, dejando la mitad al muro; si la separación queda mayor, la luz no se reparte pareja y conviene usar luminarias de menos lúmenes y poner más.',
                ],
                [
                  { b: 'El promedio no basta para la medición' },
                  ': según el instructivo del ISP, el promedio vale solo si todas las lecturas están dentro de ±20 % de él, y para la iluminación general recomienda una uniformidad de 0,8. El método de los lúmenes no calcula ninguna de las dos.',
                ],
              ],
            },
            {
              type: 'p',
              content: [
                {
                  ifGuide: 'deslumbramiento-led-ugr',
                  parts: [
                    'El deslumbramiento tampoco entra en este cálculo: lo explicamos en ',
                    { text: 'la guía de deslumbramiento', to: { guide: 'deslumbramiento-led-ugr' } },
                    '. ',
                  ],
                },
                'Si quieres el cálculo de tu recinto, pide un ',
                { text: 'estudio lumínico', to: { route: '/estudio-luminico' } },
                '.',
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'altura-de-montaje-y-tipo-de-luminaria',
      title: 'Altura de montaje y tipo de luminaria',
      blocks: [
        {
          type: 'p',
          content: [
            'Esta sección es para bodegas cerradas, con muros. Mientras más abierto es el haz y más alta está la luminaria, más superficie ilumina, pero llega menos luz al plano de trabajo (ley del inverso del cuadrado). Por eso la separación máxima depende del haz y de la altura sobre el plano de trabajo: como en el ejemplo, hasta 1,5 veces h con haz abierto en locales de 6 a 10 m, y 1,2 veces h con haz cerrado en los de más de 10 m.',
          ],
        },
        {
          type: 'p',
          content: [
            'Estas son algunas opciones del catálogo: dos ',
            { text: 'campanas LED', to: { category: 'campanas-led' } },
            ' y dos luminarias herméticas.',
          ],
        },
        {
          type: 'list',
          items: [
            [{ text: 'Campana LED UFO NF3 200W', to: { products: [4122737] } }, ': 200 W, 30.000 lm, 150 lm/W, IP66.'],
            [{ text: 'Campana LED UFO NF8 Pro 300W', to: { products: [24043822] } }, ': 300 W, 45.000 lm, 150 lm/W, IP65, apertura de 90°.'],
            [{ text: 'Estanca LED 40W', to: { products: [2506428] } }, ' de 120 cm: 40 W, 4.400 lm, IP65 e IK08.'],
            [{ text: 'Canoa LED hermética 2x18W', to: { products: [2506690] } }, ': IP65 e IK07, para dos tubos LED T8 de 120 cm.'],
          ],
        },
        { type: 'products', products: [4122737, 24043822, 2506428, 2506690] },
        {
          type: 'p',
          content: [
            'También puedes ver ',
            { text: 'otras luminarias lineales del catálogo', to: { category: 'lineales-led' } },
            '. Las fichas no indican una altura de montaje: la altura y la cantidad salen del cálculo. El grado IP indica la protección contra el polvo y el agua, y el IK, contra los golpes.',
          ],
        },
      ],
    },
    {
      id: 'galpon-sin-muros',
      title: 'Galpón sin muros: cuenta como alumbrado exterior',
      blocks: [
        {
          type: 'p',
          content: [
            'Según el D.S. N°1/2022, la norma lumínica, no pierden la condición de alumbrado exterior las fuentes instaladas bajo techo y sin muros que dejan salir la luz hacia el exterior, como los galpones industriales. Es decir, la norma alcanza a los exteriores, incluidos los techados sin muros.',
          ],
        },
        {
          type: 'p',
          content: [
            'En las áreas de trabajo exteriores con alumbrado industrial, el D.S. N°1/2022 no permite superar en más de un 20 % los niveles de la norma NCh3833/2:2023, y donde no hay faena la iluminación se apaga o se reduce al menos a la mitad: ahí más luz no siempre es mejor.',
            {
              ifGuide: 'norma-luminica-ds-1-2022',
              parts: [
                ' Para saber qué más le exige a la luminaria y desde cuándo, consulta ',
                { text: 'la guía de la norma lumínica', to: { guide: 'norma-luminica-ds-1-2022' } },
                '.',
              ],
            },
          ],
        },
        {
          type: 'p',
          content: ['¿Necesitas el D.S. N°1/2022? Te asesoramos: escríbenos a ', { text: 'ventas@elights.cl', to: { mail: {} } }, '.'],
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
              { b: 'Lúmenes antes que watts.' },
              ' Vemos que muchos clientes comparan las luminarias por su potencia o su consumo. Para nosotros pesa más el flujo luminoso, porque define para qué aplicación sirve cada una: en la bodega limpia del ejemplo, con campanas de 200 W, hacen falta 6 u 8 según sus lúmenes.',
            ],
            [
              { b: 'Protección a la medida del uso.' },
              ' No siempre hace falta el IP o el IK más alto: en ocasiones se pide uno que la aplicación no justifica. Te recomendamos pedir el grado que justifica el uso real de tu bodega.',
            ],
          ],
        },
        {
          type: 'p',
          content: ['Si tu proyecto no tiene una especificación clara, te orientamos en ', { text: 'ventas@elights.cl', to: { mail: {} } }, '.'],
        },
      ],
    },
    {
      id: 'cuando-conviene-pedir-un-estudio-luminico',
      title: 'Cuándo conviene pedir un estudio lumínico',
      blocks: [
        {
          type: 'list',
          items: [
            ['Cuando necesitas la luz en cada punto o la uniformidad, y no solo el promedio: el método de los lúmenes da solo el valor medio.'],
            ['Cuando no tienes la tabla del factor de utilización de la luminaria: sin ella, el CU del cálculo es solo un supuesto.'],
            [
              'Cuando la bodega tiene zonas con tareas distintas: en la tabla del artículo 103, una tarea puede pedir 300, 500 o 1.000 lux en vez de 150.',
            ],
            ['Cuando la separación entre luminarias no cuadra con la altura: si pasa del tope, la luz no se reparte pareja.'],
            ['Cuando es un galpón sin muros: cuenta como alumbrado exterior.'],
          ],
        },
        {
          type: 'callout',
          tone: 'consejo',
          content: [
            'El estudio lumínico de eLIGHTS modela el recinto en DIALux con los archivos fotométricos (IES) de las luminarias propuestas y entrega los lux punto por punto, la iluminancia media y la uniformidad, y los compara con lo que pide el proyecto.',
          ],
        },
        {
          type: 'p',
          content: [
            'Esta guía no cubre la iluminación de emergencia: el instructivo del ISP la deja fuera y el ISP la trata en una nota técnica aparte, la NT N°126 de 2024.',
          ],
        },
        {
          type: 'p',
          content: ['Si ya tienes la especificación de tu bodega, ', { text: 'solicita una propuesta técnica', to: { route: '/cotizador' } }, '.'],
        },
      ],
    },
  ],
  finalBox: {
    title: 'Pide un estudio lumínico',
    text: 'Las medidas, la altura y el uso de la bodega nos permiten calcular su iluminación con la fotometría de las luminarias.',
    button: { label: 'Solicitar estudio lumínico', route: '/estudio-luminico' },
  },
  sources: [
    {
      label: 'D.S. N°594, Reglamento sobre Condiciones Sanitarias y Ambientales Básicas en los Lugares de Trabajo, art. 103 — Ministerio de Salud (Biblioteca del Congreso Nacional)',
      url: 'https://www.bcn.cl/leychile/navegar?idNorma=167766',
      reviewed: '03-12-2026',
    },
    {
      label: 'Instructivo para evaluación de la luminancia e iluminancia en los lugares de trabajo (2.ª versión, 2021) — Instituto de Salud Pública (ISP)',
      url: 'https://www.ispch.gob.cl/wp-content/uploads/2021/02/Instructivo-Evaluacion-Iluminaci%C3%B3n-Iluminancia-v2-2021.pdf',
      reviewed: '03-12-2026',
    },
    {
      label: '¿Qué luminosidad debe tener un lugar de trabajo? — Dirección del Trabajo',
      url: 'https://dt.gob.cl/portal/1628/w3-article-60455.html',
      reviewed: '03-12-2026',
    },
    {
      label: 'Cálculos en iluminación de interiores (Javier García Fernández y Oriol Boix) — Universitat Politècnica de Catalunya (UPC)',
      url: 'https://recursos.citcea.upc.edu/llum/interior/iluint2.html',
      reviewed: '03-12-2026',
    },
    {
      label: 'Ejercicios (iluminación de interiores, Javier García Fernández y Oriol Boix) — Universitat Politècnica de Catalunya (UPC)',
      url: 'https://recursos.citcea.upc.edu/llum/interior/iluint3.html',
      reviewed: '03-12-2026',
    },
    {
      label: 'D.S. N°1/2022 — Ministerio del Medio Ambiente (Biblioteca del Congreso Nacional)',
      url: 'https://www.bcn.cl/leychile/navegar?i=1197027',
      reviewed: '03-12-2026',
    },
    {
      label: 'Pliego Técnico Normativo RIC N°10 «Instalaciones de uso general» — Superintendencia de Electricidad y Combustibles (SEC)',
      url: 'https://www.sec.cl/sitio-web/wp-content/uploads/2021/01/RIC-N10-Instalaciones-de-uso-general.pdf',
      reviewed: '03-12-2026',
    },
    {
      label: 'Nota técnica N°126/2024, «Criterios a considerar para una iluminación de emergencia» — Instituto de Salud Pública (ISP)',
      url: 'https://www.ispch.gob.cl/wp-content/uploads/2024/11/NT-126-CRITERIOS-A-CONSIDERAR-PARA-UNA-ILUMINACION-DE-EMERGENCIA.pdf',
      reviewed: '03-12-2026',
    },
  ],
  sourcesReviewed: '03-12-2026',
  history: [{ date: '03-12-2026', change: 'publicación de la guía.' }],
  related: [
    { guide: 'deslumbramiento-led-ugr', title: 'Deslumbramiento LED', text: 'qué es y cómo evitarlo en oficinas, bodegas y patios.' },
    {
      guide: 'iluminacion-de-patios-de-carga',
      title: 'Iluminación de patios de carga',
      text: 'cómo iluminar las zonas exteriores de carga.',
    },
    {
      guide: 'antes-de-cotizar-un-proyecto-led',
      title: 'Antes de cotizar un proyecto de iluminación LED',
      text: 'qué revisar y qué datos reunir antes de pedir una propuesta.',
    },
  ],
};

export default guide;
