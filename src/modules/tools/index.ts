import { formatDateEs, ratesFor, ratesLabel } from '../../core/rates';
import { taxRates } from '../../data';
import { esc } from '../../ui/escape';
import { openFloatingCalc } from '../../ui/floatingCalc';

const OFFICIAL_PORTALS: readonly { name: string; desc: string; url: string }[] = [
  {
    name: 'Tratamiento arancelario · SUNAT',
    desc: 'Consulta de subpartidas nacionales, derechos ad valorem, IGV, IPM y medidas.',
    url: 'https://www.sunat.gob.pe/orientacionaduanera/nomenclaturaarancelaria/tratamiento.html',
  },
  {
    name: 'Ley General de Aduanas · D. Leg. 1053',
    desc: 'Marco normativo de regímenes, deuda tributaria aduanera y control.',
    url: 'https://www.sunat.gob.pe/legislacion/procedim/normasadua/gja-03.htm',
  },
  {
    name: 'Valoración aduanera · DESPA-PE.01.10a',
    desc: 'Procedimiento específico de valoración de mercancías según el Acuerdo de la OMC.',
    url: 'https://www.sunat.gob.pe/legislacion/procedim/despacho/importacion/importacA/procEspecif/despa-pe-01-10a.htm',
  },
  {
    name: 'Acuerdos Comerciales · MINCETUR',
    desc: 'Reglas de origen, certificados y preferencias arancelarias vigentes del Perú.',
    url: 'https://www.acuerdoscomerciales.gob.pe/',
  },
  {
    name: 'Ventanilla Única de Comercio Exterior · VUCE',
    desc: 'Trámites de mercancías restringidas ante SENASA, DIGEMID, DIGESA y otras entidades.',
    url: 'https://www.vuce.gob.pe/',
  },
];

export function renderToolsView(): string {
  const years = Object.keys(taxRates.years).sort();
  const nowDate = new Date();
  const today = ratesFor(nowDate);

  return `
    <div class="inc-head">
      <div>
        <div class="kicker">Recursos operativos · Perú</div>
        <h1>Herramientas de cálculo y tasas</h1>
      </div>
    </div>

    <div class="grid-2-eq">
      <section class="card">
        <div class="kicker">Aritmética libre</div>
        <h2>Calculadora auxiliar flotante</h2>
        <p class="muted">Siempre abre vacía y se superpone a cualquier expediente o ejercicio sin perder tu trabajo.</p>
        <div>
          <button type="button" class="btn primary" data-tools-action="open-calc">Abrir calculadora flotante</button>
        </div>
      </section>

      <section class="card">
        <div class="kicker">Liquidación en cascada</div>
        <h2>Calculadora de Valoración y Tributos</h2>
        <p class="muted">Calcula CIF, ajustes del Art. 8, Ad Valorem, ISC, antidumping, IGV/IPM por año, redondeo SUNAT RECA-PG.03 y percepción.</p>
        <div>
          <a class="btn primary" href="#/valuation/calculadora">Abrir calculadora de valoración →</a>
        </div>
      </section>
    </div>

    <div class="grid-2-eq">
      <section class="card">
        <div class="kicker">Referencia tributaria</div>
        <h2>Tasas IGV e IPM por periodo (Ley 32387)</h2>
        <p class="muted">${esc(taxRates.source)}</p>
        <p><b>Hoy (${formatDateEs(nowDate)}):</b> <span class="mono">${esc(ratesLabel(today))}</span>${today.verified ? '' : ' · PENDIENTE DE VERIFICAR (año fuera de la tabla)'}</p>
        <div class="ct-table-wrap">
          <table class="ct-table">
            <thead>
              <tr>
                <th>Año</th>
                <th>IGV</th>
                <th>IPM</th>
                <th>Tasa conjunta</th>
              </tr>
            </thead>
            <tbody>
              ${years
                .map((y) => {
                  const r = taxRates.years[y];
                  const isDef = today.verified && Number(y) === today.year;
                  return `
                  <tr>
                    <td class="mono"><b>${y}</b> ${isDef ? '<span class="chip gold">Vigente hoy</span>' : ''}</td>
                    <td class="mono">${r.igv}%</td>
                    <td class="mono">${r.ipm}%</td>
                    <td class="mono">${r.combined}%</td>
                  </tr>
                `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
        <small class="muted">Fuente SUNAT · verifica siempre vigencia normativa para operaciones reales.</small>
      </section>

      <section class="card">
        <div class="kicker">Consultas normativas</div>
        <h2>Portales oficiales</h2>
        <p class="muted">Los ejercicios incluyen supuestos didácticos y extractos. No sustituyen una consulta oficial.</p>
        <div class="val-cascade">
          ${OFFICIAL_PORTALS.map(
            (p) => `
            <a class="edu-lesson-row" href="${esc(p.url)}" target="_blank" rel="noopener">
              <div>
                <b>${esc(p.name)}</b>
                <p class="muted">${esc(p.desc)}</p>
              </div>
              <span class="chip">Abrir ↗</span>
            </a>
          `,
          ).join('')}
        </div>
      </section>
    </div>
  `;
}

export function handleToolsClick(target: HTMLElement): boolean {
  const btn = target.closest<HTMLElement>('[data-tools-action]');
  if (!btn) return false;
  if (btn.dataset.toolsAction === 'open-calc') {
    openFloatingCalc();
    return true;
  }
  return false;
}
