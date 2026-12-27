import { equalBankField, normText } from './bankEngine';
import { academyRoutes, taxRates } from '../data';
import type {
  AcademyRoute,
  DemoStep,
  MicroLesson,
} from '../data/schemas/academy';
import type { BankCase, BankField } from '../data/schemas/bank';
import type { AcademyState, AttemptRecord } from '../state/appState';

export interface GeneratedVariant extends BankCase {
  route: AcademyRoute['id'];
  seed: number;
  pattern: string;
  guides: string[];
  curriculum?: string;
}

const CLIENTS = [
  'Importadora del Pacífico Sur S.A.C.',
  'Corporación Industrial Norte S.A.',
  'Agroexportadora Valle Verde S.A.C.',
  'Soluciones Mecánicas Andinas S.A.C.',
  'Comercial Logística del Sol S.A.C.',
  'Distribuciones Costa Andina S.A.C.',
  'Suministros Industriales del Sur S.A.C.',
];

const EVENTS: Record<AcademyRoute['id'], string> = {
  doc: 'Control documental solicita confirmar la versión autorizada y conciliar las cantidades antes de liberar.',
  inc: 'Compras pide confirmar quién contrata el transporte y en qué punto se transfiere el riesgo.',
  val: 'Valoración requiere verificar el método aplicable y los gastos realmente computables.',
  clas: 'El proveedor insiste en clasificar todas las líneas como partes; verifica las RGI y Notas.',
  tax: 'Liquidación solicita confirmar las tasas IGV/IPM vigentes para la fecha de numeración.',
  log: 'Operaciones solicita confirmar el plan y costos antes de cerrar el embarque.',
};

const CLAS_SCENARIOS: {
  a: string;
  b: string;
  fa: string;
  fb: string;
  fields: BankField[];
  solution: string;
}[] = [
  {
    a: 'Bicicleta sin motor completa desmontada',
    b: 'Faros eléctricos LED exclusivos para bicicleta',
    fa: 'Bicicleta de montaña de aluminio aro 29" sin motor, enviada completamente desarmada en caja para ahorro de flete; incluye cuadro, horquilla, ruedas, frenos, transmisión, manubrio y sillín completos. Solo requiere ensamblaje.',
    fb: 'Faros eléctricos recargables LED delantero y posterior, diseñados exclusivamente para fijarse al manubrio y tija de bicicletas; importados aparte.',
    fields: [
      { key: 'a', label: 'Subpartida nacional A (10 dígitos)', expected: '8712000000', initial: '', kind: 'code' },
      {
        key: 'ruleA',
        label: 'Sustento legal A',
        expected: 'RGI 1 y 2a · alcance de la partida',
        initial: '',
        kind: 'select',
        options: [
          'RGI 1 y 6 · clasificación como parte',
          'RGI 3b · carácter esencial',
          'RGI 2b · asociación de materias',
          'RGI 1 y 2a · alcance de la partida',
        ],
      },
      { key: 'b', label: 'Subpartida nacional B (10 dígitos)', expected: '8512100000', initial: '', kind: 'code' },
      {
        key: 'ruleB',
        label: 'Sustento legal B',
        expected: 'Nota 2 f) Sección XVII y RGI 1 y 6',
        initial: '',
        kind: 'select',
        options: [
          'RGI 1 y 6 · alcance de 87.14',
          'RGI 2a · alcance de presentación',
          'RGI 3b · carácter esencial',
          'Nota 2 f) Sección XVII y RGI 1 y 6',
        ],
      },
    ],
    solution:
      'A: 8712.00.00.00 (RGI 1 y 2a: bicicleta completa desmontada, no partes sueltas de 87.14). B: 8512.10.00.00 (Nota 2 f) Sección XVII excluye aparatos eléctricos del cap. 85; RGI 1 y 6). Fuente: D.S. 404-2021-EF.',
  },
  {
    a: 'Sillines para bicicleta',
    b: 'Pedales para bicicleta',
    fa: 'Sillines de repuesto de bicicleta, importados por separado; no corresponden a motocicletas ni sillas de ruedas.',
    fb: 'Pedales mecánicos de repuesto para bicicleta, no para motocicleta; importados por separado.',
    fields: [
      { key: 'a', label: 'Subpartida nacional A (10 dígitos)', expected: '8714950000', initial: '', kind: 'code' },
      {
        key: 'ruleA',
        label: 'Sustento legal A',
        expected: 'RGI 1 y 6 · clasificación como parte',
        initial: '',
        kind: 'select',
        options: [
          'RGI 1 y 2a · alcance de la partida',
          'RGI 1 y 6 · clasificación como parte',
          'RGI 3b · carácter esencial',
          'RGI 1 y 6 · alcance del capítulo 40',
        ],
      },
      { key: 'b', label: 'Subpartida nacional B (10 dígitos)', expected: '8714960000', initial: '', kind: 'code' },
      {
        key: 'ruleB',
        label: 'Sustento legal B',
        expected: 'RGI 1 y 6 · clasificación como parte',
        initial: '',
        kind: 'select',
        options: [
          'Nota 2 f) Sección XVII y RGI 1 y 6',
          'RGI 1 y 6 · clasificación como parte',
          'RGI 3b · carácter esencial',
          'RGI 1 y 6 · alcance del capítulo 40',
        ],
      },
    ],
    solution:
      'A: 8714.95.00.00 (sillines). B: 8714.96.00.00 (pedales). Ambas referencias pertenecen al grupo Los demás de 87.14; RGI 1 y 6. No hay surtido.',
  },
  {
    a: 'Neumáticos nuevos para bicicleta',
    b: 'Bicicleta infantil desmontada',
    fa: 'Neumáticos nuevos de caucho de tipo utilizado en bicicletas, no cámaras ni neumáticos usados; importados por separado.',
    fb: 'Bicicleta infantil de paseo de dos ruedas, sin motor, apta para circular, no juguete; completa en caja desmontada y solo requiere ensamblaje.',
    fields: [
      { key: 'a', label: 'Subpartida nacional A (10 dígitos)', expected: '4011500000', initial: '', kind: 'code' },
      {
        key: 'ruleA',
        label: 'Sustento legal A',
        expected: 'RGI 1 y 6 · alcance del capítulo 40',
        initial: '',
        kind: 'select',
        options: [
          'RGI 1 y 6 · clasificación como parte',
          'RGI 1 y 6 · alcance del capítulo 40',
          'RGI 3b · carácter esencial',
          'RGI 2b · asociación de materias',
        ],
      },
      { key: 'b', label: 'Subpartida nacional B (10 dígitos)', expected: '8712000000', initial: '', kind: 'code' },
      {
        key: 'ruleB',
        label: 'Sustento legal B',
        expected: 'RGI 1 y 2a · alcance de la partida',
        initial: '',
        kind: 'select',
        options: [
          'Nota 2 f) Sección XVII y RGI 1 y 6',
          'RGI 1 y 6 · clasificación como parte',
          'RGI 1 y 2a · alcance de la partida',
          'RGI 3b · carácter esencial',
        ],
      },
    ],
    solution:
      'A: 4011.50.00.00 (neumáticos nuevos de caucho para bicicleta, partida específica 40.11, RGI 1 y 6). B: 8712.00.00.00 (bicicleta sin motor completa desmontada, RGI 1 y 2a).',
  },
];

function rng(seed: number): (a: number, b: number) => number {
  let x = (seed >>> 0) || 1;
  return (a: number, b: number) => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return a + Math.floor((x / 4294967296) * (b - a + 1));
  };
}

function rounded(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function usd(x: number): string {
  return `USD ${Number(x).toFixed(2)}`;
}

function doc(title: string, rows: [string, string | number][]) {
  return {
    title,
    rows: rows.map(([a, b]) => [a, String(b)] as [string, string]),
  };
}

function field(
  key: string,
  label: string,
  expected: number | string,
  initial: number | string = '',
  kind: BankField['kind'] = 'number',
  options?: string[],
): BankField {
  return { key, label, expected, initial, kind, ...(options ? { options } : {}) };
}

export function generateAcademyVariant(
  routeId: AcademyRoute['id'],
  seed: number,
): GeneratedVariant {
  const routeIdx = academyRoutes.findIndex((r) => r.id === routeId);
  const r = academyRoutes[routeIdx];
  if (!r || !Number.isSafeInteger(seed) || seed < 1) {
    throw new Error(`Semilla o ruta inválida: ${routeId}/${seed}`);
  }

  const rand = rng(seed * 97 + routeIdx * 7919);
  const branch = seed % (routeId === 'inc' ? 5 : 3);
  const n = rand(12, 35);
  const k = seed % 997;
  const fob = 5000 + rand(1, 45) * 100 + k;
  const freight = rand(6, 20) * 50;
  const ins = rand(3, 10) * 10;
  const client = CLIENTS[(seed - 1 + routeIdx * 2) % CLIENTS.length];

  const base: Omit<GeneratedVariant, 'brief' | 'docs' | 'annexes' | 'fields' | 'solution'> = {
    id: `V-${routeId}-${seed}`,
    route: routeId,
    seed,
    pattern: String(branch),
    area: r.area,
    title: `Operación inédita · ${r.name}`,
    client,
    difficulty: 'Intermedio',
    hint: r.guides[0],
    guides: [...r.guides],
    correct: 'send',
    action: 'Registrar y derivar',
    event: EVENTS[routeId],
    canInspect: false,
    requireDataBeforeDecide: false,
    impact: {
      amount: 0,
      formula: 'Práctica procedural por semilla',
      description: 'Operación generada para entrenamiento autónomo.',
    },
  };

  if (routeId === 'doc') {
    const qty = n * 12;
    const missing = branch === 1;
    const actual = qty + (missing ? 12 : 0);
    const gross = qty * 5 + 48;
    const origin = 'Italia';
    return {
      ...base,
      correct: missing ? 'hold' : 'send',
      brief:
        'Concilia unidades y versiones. Si existe discrepancia sin respaldo, retén para aclaración; registra la cantidad físicamente documentada y el peso vigente.',
      docs: [
        doc(`Factura comercial · INV-${seed}`, [
          ['Mercancía', 'Válvulas de bola de acero'],
          ['Cantidad comercial', `${n} docenas`],
          ['Origen', origin],
          ['Comprador', client],
          ['Moneda', 'USD'],
        ]),
        doc(`B/L · BL-${seed}`, [
          ['Embarque', 'Amberes, Bélgica'],
          ['Peso bruto', `${gross / 1000} t métricas`],
          ['Bultos', '12 cajas'],
        ]),
        doc('Packing list V1', [
          ['Cantidad', `${qty} piezas`],
          ['Peso bruto', `${gross + 20} kg`],
        ]),
      ],
      annexes: [
        {
          title: 'Packing list V2 · confirmado',
          text: `Sustituye V1. Cantidad registrada en almacén: ${actual} piezas; bruto ${gross} kg. ${
            missing
              ? 'No existe aclaración del proveedor sobre diferencia de cantidad; requiere conciliación.'
              : 'Proveedor confirma coincidencia de cantidades.'
          }`,
        },
        {
          title: 'Origen e instrucciones',
          text: 'Fabricación en Italia. Embarque desde Bélgica; no se reclama trato preferencial. No modificar datos sin evidencia.',
        },
      ],
      fields: [
        field('qty', 'Cantidad documentada V2 (piezas)', actual),
        field('gross', 'Peso bruto vigente (kg)', gross),
        field('origin', 'País de origen', origin, '', 'select', [
          'Italia',
          'Bélgica',
          'Francia',
          'Alemania',
        ]),
      ],
      solution: `Factura: ${qty} piezas; V2: ${actual}. Bruto ${gross} kg y origen Italia. ${
        missing
          ? 'La cantidad difiere sin aclaración: retener.'
          : 'Las unidades concilian: derivar.'
      } Criterio de trazabilidad y control de versiones.`,
    };
  }

  if (routeId === 'inc') {
    const terms = ['FCA', 'CIP', 'DPU', 'CFR', 'CIF'] as const;
    const term = terms[branch];
    const paid = branch !== 0;
    const insured = branch === 1 || branch === 4;
    const unload = branch === 2 ? 180 : 0;
    const amount = fob + (paid ? freight : 0) + (insured ? ins : 0) + unload;
    const risk = [
      'Entrega al transportista en terminal de origen',
      'Entrega al primer transportista en origen',
      'Mercancía descargada en destino',
      'A bordo del buque en origen',
      'A bordo del buque en origen',
    ][branch];
    const place = [
      'terminal Shanghái',
      'terminal Callao',
      'almacén Callao',
      'Callao',
      'Callao',
    ][branch];
    const cover =
      branch === 1
        ? 'Cláusula A'
        : branch === 4
          ? 'Cláusula C'
          : 'Sin obligación por la regla';

    return {
      ...base,
      curriculum: 'inc-121',
      brief:
        'Determina el componente comercial sin transporte principal, prima ni descarga adicional; asigna las obligaciones contractuales conforme a Incoterms® 2020.',
      docs: [
        doc(`Contrato de compraventa ${seed}`, [
          ['Mercancía', 'Repuestos industriales'],
          ['Incoterm 2020', `${term} ${place}`],
          ['Precio contractual', usd(amount)],
          [
            'Transporte',
            [
              'Contenedor · entrega al transportista en terminal Shanghái',
              'Multimodal · entrega al primer transportista en origen; flete hasta terminal Callao',
              'Multimodal · traslado hasta almacén Callao y entrega descargada',
              'Marítimo · entrega a bordo en Shanghái; flete hasta Callao',
              'Marítimo · entrega a bordo en Shanghái; flete y seguro hasta Callao',
            ][branch],
          ],
          ['Destino', 'Callao'],
        ]),
      ],
      annexes: [
        {
          title: 'Desglose del precio',
          text: `Flete principal ${usd(freight)} (${paid ? 'incluido' : 'no incluido'}). Prima ${usd(ins)} (${insured ? 'incluida' : 'no incluida'}). Descarga adicional incluida: ${usd(unload)}. Sin otros gastos en el precio.`,
        },
        {
          title: 'Condiciones pactadas',
          text: 'Se aplican las obligaciones estándar de Incoterms® 2020 sin modificaciones; cuando corresponde, la cobertura se rige por las cláusulas de carga equivalentes a las Institute Cargo Clauses.',
        },
      ],
      fields: [
        field('base', 'Componente comercial sin gastos indicados (USD)', fob),
        field(
          'flete',
          'Quién contrata el flete principal',
          paid ? 'Vendedor' : 'Comprador',
          '',
          'select',
          ['Comprador', 'Vendedor'],
        ),
        field('seg', 'Seguro obligatorio del vendedor', cover, '', 'select', [
          'Cláusula A',
          'Cláusula C',
          'Sin obligación por la regla',
        ]),
        field('risk', 'Punto de transferencia del riesgo', risk, '', 'select', [
          'Entrega al transportista en terminal de origen',
          'Entrega al primer transportista en origen',
          'Mercancía descargada en destino',
          'A bordo del buque en origen',
        ]),
      ],
      solution: `${term}: componente comercial ${usd(fob)}; flete ${paid ? 'vendedor' : 'comprador'}; seguro: ${cover}; riesgo: ${risk}. ICC, Incoterms® 2020.`,
    };
  }

  if (routeId === 'val') {
    const term = ['CFR', 'CIF', 'FOB'][branch];
    const adj = branch === 0 ? rand(1, 8) * 50 : 0;
    const amount = fob + (branch === 2 ? 0 : freight) + (branch === 1 ? ins : 0);
    const va = fob + freight + ins + adj;
    return {
      ...base,
      criticalFieldLabels: ['Ajustes adicionales (USD)'],
      brief:
        'Determina los componentes del valor de transacción aceptado y corrige el borrador sin duplicar gastos.',
      docs: [
        doc(`Commercial invoice · INV-${seed}`, [
          ['Mercancía', 'Carcasas plásticas moldeadas'],
          ['Incoterm 2020', term + (branch === 2 ? ' Shanghái' : ' Callao')],
          ['Total', usd(amount)],
          ['Moneda', 'USD'],
        ]),
        doc('Borrador de valoración', [
          ['FOB comercial', usd(amount)],
          ['Flete', usd(freight)],
          ['Seguro', usd(branch === 2 ? 0 : ins)],
          ['Ajustes', 'USD 0'],
        ]),
      ],
      annexes: [
        {
          title: 'Transporte y seguro',
          text: `Flete hasta Callao: ${usd(freight)} (${branch === 2 ? 'no incluido' : 'incluido en factura'}). Prima acreditada: ${usd(ins)} (${branch === 1 ? 'incluida' : 'no incluida'}). Transporte posterior separado: ${usd(rand(2, 8) * 50)}.`,
        },
        {
          title: 'Declaración del comprador',
          text: adj
            ? `Molde entregado gratuitamente para producción. Importe atribuible ${usd(adj)}, no incluido. No existen otros ajustes; procede el valor de transacción.`
            : 'No existen ajustes adicionales. Se acepta el método del valor de transacción.',
        },
      ],
      fields: [
        field('fob', 'FOB comercial (USD)', fob, amount),
        field('freight', 'Flete (USD)', freight, freight),
        field('insurance', 'Seguro (USD)', ins, branch === 2 ? 0 : ins),
        field('adj', 'Ajustes adicionales (USD)', adj, 0),
        field('va', 'Valor en aduana (USD)', va),
      ],
      solution: `${term}: precio ${usd(amount)}. FOB ${usd(fob)} + flete ${usd(freight)} + prima ${usd(ins)} + ajuste ${usd(adj)} = ${usd(va)}. Excluir traslado posterior separado. DESPA-PE.01.10a; Acuerdo de Valoración OMC art. 8.`,
    };
  }

  if (routeId === 'clas') {
    const sc = CLAS_SCENARIOS[branch];
    return {
      ...base,
      curriculum: 'clas-102',
      brief:
        'Clasifica las referencias independientes y sustenta el fundamento legal de cada una.',
      docs: [
        doc(`Factura de movilidad urbana · ${seed}`, [
          ['Serie A', sc.a],
          ['Serie B', sc.b],
          ['Presentación', 'Dos referencias embaladas por separado'],
        ]),
      ],
      annexes: [
        {
          title: 'Ficha técnica · Serie A y Serie B',
          text: `Serie A: ${sc.fa} | Serie B: ${sc.fb}`,
        },
        {
          title: 'Extracto de Arancel D.S. 404-2021-EF',
          text: '8712.00.00.00 Bicicletas sin motor; 8714.95.00.00 Sillines; 8714.96.00.00 Pedales; 8512.10.00.00 Alumbrado eléctrico de bicicleta (Nota 2 f Sec. XVII); 4011.50.00.00 Neumáticos nuevos para bicicleta.',
        },
      ],
      fields: sc.fields,
      solution: sc.solution,
    };
  }

  if (routeId === 'tax') {
    const year = seed % 2 ? 2026 : 2027;
    const rate = taxRates.years[String(year)] ?? taxRates.years['2026'];
    const va1 = 10000 + rand(1, 20) * 100 + k * 100;
    const va2 = 5000 + rand(1, 20) * 100;
    const av1 = rounded(va1 * 0.06);
    const av2 = 0;
    const baseTax = va1 + va2 + av1;
    const igv = rounded((baseTax * rate.igv) / 100);
    const ipm = rounded((baseTax * rate.ipm) / 100);
    const total = rounded(av1 + igv + ipm);

    return {
      ...base,
      guides: [
        r.guides[0],
        'Aplica las tasas IGV/IPM del año de numeración indicado en el expediente.',
        r.guides[2],
      ],
      brief: `Liquida los derechos y los dos impuestos de una importación numerada el 10/12/${year}. No incluye percepción, ISC ni otros conceptos.`,
      docs: [
        doc('Serie 001 · DAM simulada', [
          ['Mercancía', 'Platos de polipropileno'],
          ['Subpartida', '3924.10.90.00'],
          ['Origen', 'India, sin preferencia'],
          ['Valor en aduana', usd(va1)],
        ]),
        doc('Serie 002 · DAM simulada', [
          ['Mercancía', 'Rodamientos de bolas completos'],
          ['Subpartida', '8482.10.00.00'],
          ['Origen', 'India, sin preferencia'],
          ['Valor en aduana', usd(va2)],
        ]),
        doc('Registro anterior', [
          ['Fecha', `10/12/${year}`],
          ['IGV', usd(baseTax * 0.16)],
          ['IPM', usd(baseTax * 0.02)],
          ['Ad valorem serie 002', usd(branch === 1 ? va2 * 0.06 : 0)],
        ]),
      ],
      annexes: [
        {
          title: 'Extracto arancelario del ejercicio',
          text: 'D.S. 404-2021-EF: 3924.10.90.00 A/V general base 6%; 8482.10.00.00 A/V general base 0%. Tasas referenciales del ejercicio. Sin preferencias solicitadas.',
        },
        {
          title: `Parámetros ${year}`,
          text: `Ley 32387: IGV ${rate.igv}%; IPM ${rate.ipm}%. Base simplificada VA más derechos. Sin ISC, percepción ni otros conceptos.`,
        },
      ],
      fields: [
        field('av1', 'Ad valorem serie 001 (USD)', av1),
        field('av2', 'Ad valorem serie 002 (USD)', av2),
        field('base', 'Base conjunta (USD)', baseTax),
        field('igv', 'IGV (USD)', igv),
        field('ipm', 'IPM (USD)', ipm),
        field('total', 'Total evaluado (USD)', total),
      ],
      solution: `A/V 001 ${usd(av1)}, 002 ${usd(av2)}; base ${usd(baseTax)}; IGV ${usd(igv)}, IPM ${usd(ipm)}; total ${usd(total)}. Ley 32387; TUO IGV art. 13.e.`,
    };
  }

  // log
  if (branch === 0) {
    const order = 200 + n * 7;
    const height = 1150;
    const layers = 4;
    const weight = rand(12, 20);
    const cap = 32;
    const pallets = Math.ceil(order / cap);
    return {
      ...base,
      brief:
        'Planifica pallets completos y el último parcial según patrón autorizado.',
      docs: [
        doc('Pedido de almacén', [
          ['Mercancía', 'Cajas de repuestos'],
          ['Pedido', `${order} cajas`],
          ['Caja', '500 × 300 × 250 mm'],
          ['Bruto por caja', `${weight} kg`],
        ]),
        doc('Pallet', [
          ['Base', '1,200 × 1,000 mm'],
          ['Altura', '150 mm'],
          ['Tara', '25 kg'],
          ['Límite bruto', '1,000 kg'],
        ]),
      ],
      annexes: [
        {
          title: 'Patrón autorizado',
          text: '8 cajas por capa, sin sobresalir, rotación en planta permitida. No voltear.',
        },
        {
          title: 'Restricción de almacén',
          text: 'Altura total máxima 1,150 mm. Último pallet puede ser parcial.',
        },
      ],
      fields: [
        field('layers', 'Capas por pallet', layers),
        field('cap', 'Cajas por pallet completo', cap),
        field('gross', 'Peso bruto completo (kg)', cap * weight + 25),
        field('count', 'Pallets necesarios', pallets),
      ],
      solution: `Altura (${height}−150)/250 = 4 capas. Capacidad ${cap}; bruto ${cap * weight + 25} kg; ${order}/${cap} redondeado arriba = ${pallets}.`,
    };
  }

  if (branch === 1) {
    const cost = fob + freight + ins;
    const price = rounded(cost / 0.8);
    return {
      ...base,
      brief:
        'Emite una cotización CIF con margen sobre ventas. Excluye los costos asumidos por el comprador.',
      docs: [
        doc('Costos de exportación', [
          ['Mercancía', 'Repuestos industriales'],
          ['Costo hasta FOB', usd(fob)],
          ['Flete', usd(freight)],
          ['Prima fija', usd(ins)],
          ['Transporte posterior comprador', 'USD 300'],
        ]),
      ],
      annexes: [
        {
          title: 'Política comercial',
          text: 'Margen 20% sobre precio de venta; prima fija cubre condiciones pactadas. Sin otros costos ni impuestos.',
        },
      ],
      fields: [
        field('cost', 'Costo atribuible (USD)', cost),
        field('price', 'Precio de venta (USD)', price),
      ],
      solution: `Costo ${usd(cost)}. Precio = costo / 0.80 = ${usd(price)}. Margen sobre ventas no equivale a recargo.`,
    };
  }

  const weight = 900 + n * 10;
  const cost = 1800 + n * 10;
  return {
    ...base,
    brief:
      'Contrata una oferta que cumpla simultáneamente capacidad, plazo y presupuesto.',
    docs: [
      doc('Solicitud de transporte', [
        ['Carga', `${weight} kg`],
        ['Plazo puerta a puerta', '8 días'],
        ['Presupuesto', 'USD 3,000'],
      ]),
      doc('Oferta A', [
        ['Capacidad', `${weight + 100} kg`],
        ['Tránsito', '4 días'],
        ['Flete', usd(cost - 400)],
        ['Recogida y entrega', 'USD 400'],
      ]),
      doc('Oferta B', [
        ['Capacidad', `${weight + 150} kg`],
        ['Tránsito', '6 días'],
        ['Costo total', usd(cost - 200)],
      ]),
      doc('Oferta C', [
        ['Capacidad', `${weight - 100} kg`],
        ['Tránsito', '3 días'],
        ['Costo total', usd(cost - 300)],
      ]),
    ],
    annexes: [
      {
        title: 'SLA',
        text: 'Sumar 3 días de recogida y entrega a cada tránsito. No fraccionar; costos totales B/C ya incluyen recogida y entrega.',
      },
    ],
    fields: [
      field('offer', 'Oferta contratada', 'Oferta A', '', 'select', [
        'Oferta A',
        'Oferta B',
        'Oferta C',
      ]),
      field('days', 'Días puerta a puerta', 7),
      field('cost', 'Costo total (USD)', cost),
    ],
    solution: `Oferta A cumple capacidad, 7 días y ${usd(cost)}. B excede 8 días; C no cubre el peso.`,
  };
}

export function checkLessonAnswer(
  lesson: MicroLesson,
  rawAnswer: string,
): boolean {
  const synthField: BankField = {
    key: 'ans',
    label: lesson.title,
    expected: lesson.answer,
    initial: '',
    kind: lesson.kind,
    options: lesson.options,
  };
  return equalBankField(synthField, rawAnswer);
}

export function checkDemoField(
  fieldDef: DemoStep['field'],
  rawAnswer: string,
): boolean {
  const synth: BankField = {
    key: fieldDef.key,
    label: fieldDef.label,
    expected: fieldDef.expected,
    initial: '',
    kind: fieldDef.kind,
    options: fieldDef.options,
  };
  if (equalBankField(synth, rawAnswer)) return true;
  if (fieldDef.accept && fieldDef.accept.length > 0) {
    const n = normText(rawAnswer);
    return fieldDef.accept.some((a) => normText(a) === n);
  }
  return false;
}

export interface DiagnosticItem {
  id: string;
  prompt: string;
  expected: number;
  routeHint: AcademyRoute['id'];
}

export const DIAGNOSTIC_ITEMS: readonly DiagnosticItem[] = [
  { id: 'd1', prompt: 'Factura: 9 docenas. Registra piezas.', expected: 108, routeHint: 'doc' },
  { id: 'd2', prompt: 'CFR USD 4,800 incluye flete USD 800. Registra FOB comercial.', expected: 4000, routeHint: 'val' },
  { id: 'd3', prompt: 'Base IGV/IPM 2026: USD 2,000. Registra IPM (USD).', expected: 50, routeHint: 'tax' },
];

export function evaluateDiagnostic(answers: Record<string, string>): {
  correct: number;
  total: number;
  recommendedRoute: AcademyRoute['id'];
  checks: { id: string; ok: boolean; expected: number }[];
} {
  const checks = DIAGNOSTIC_ITEMS.map((item) => {
    const raw = String(answers[item.id] ?? '').replace(/,/g, '').trim();
    const num = raw === '' ? Number.NaN : Number(raw);
    const ok = Number.isFinite(num) && Math.abs(num - item.expected) < 0.011;
    return { id: item.id, ok, expected: item.expected };
  });
  const firstFail = DIAGNOSTIC_ITEMS.find((_, i) => !checks[i].ok);
  return {
    correct: checks.filter((c) => c.ok).length,
    total: checks.length,
    recommendedRoute: firstFail ? firstFail.routeHint : 'inc',
    checks,
  };
}

export interface RouteProgress {
  lessonsDone: number;
  lessonsTotal: number;
  demoDone: boolean;
  practiceCount: number;
  autonomousPassCount: number;
  bestAccuracy: number | null;
}

export function getRouteProgress(
  route: AcademyRoute,
  academy: AcademyState,
  ownAcademyRecords: readonly AttemptRecord[],
): RouteProgress {
  const lessonsDone = route.lessons.filter(
    (_, i) => Boolean(academy.lessons[`${route.id}:${i}`]),
  ).length;
  const routeRecs = ownAcademyRecords.filter((r) => r.route === route.id);
  const practiceCount = routeRecs.filter((r) => r.stage !== 'demonstrate').length;
  const autonomousPassCount = routeRecs.filter(
    (r) => r.stage === 'demonstrate' && r.ok && !r.hinted && !r.glossaryOpened,
  ).length;
  const bestAccuracy = routeRecs.length
    ? Math.max(...routeRecs.map((r) => r.accuracy))
    : null;

  return {
    lessonsDone,
    lessonsTotal: route.lessons.length,
    demoDone: Boolean(academy.demos[route.id]),
    practiceCount,
    autonomousPassCount,
    bestAccuracy,
  };
}

export function getRecommendedStep(
  routes: readonly AcademyRoute[],
  academy: AcademyState,
  ownAcademyRecords: readonly AttemptRecord[],
): { route: AcademyRoute; label: string; href: string } {
  for (const r of routes) {
    const p = getRouteProgress(r, academy, ownAcademyRecords);
    if (p.lessonsDone < p.lessonsTotal) {
      const nextIdx = r.lessons.findIndex(
        (_, i) => !academy.lessons[`${r.id}:${i}`],
      );
      return {
        route: r,
        label: `Completa la microlección ${nextIdx + 1}/${p.lessonsTotal} de ${r.name}`,
        href: `#/academy/leccion/${r.id}/${nextIdx}`,
      };
    }
    if (!p.demoDone) {
      return {
        route: r,
        label: `Completa la demostración guiada de ${r.name}`,
        href: `#/academy/demo/${r.id}`,
      };
    }
    if (p.autonomousPassCount === 0) {
      return {
        route: r,
        label: `Demuestra tu criterio en una operación inédita de ${r.name}`,
        href: `#/academy/ruta/${r.id}`,
      };
    }
  }
  const first = routes[0];
  return {
    route: first,
    label: 'Todas las rutas avanzadas · practica con nuevas variantes',
    href: `#/academy/ruta/${first.id}`,
  };
}
