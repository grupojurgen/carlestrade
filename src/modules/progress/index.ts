import { sealOf } from '../../core/bankEngine';
import {
  computeAchievements,
  computeBankStreak,
  computeCompetencyStats,
  computeMeritRank,
  type CompetencyStat,
} from '../../core/evidence';
import {
  APP_VERSION,
  can,
  getAppState,
  ownRecords,
  type AttemptRecord,
} from '../../state/appState';
import { esc } from '../../ui/escape';

let copiedNotice = '';

function renderSubnav(tab: 'skills' | 'hist' | 'linkedin'): string {
  return `
    <div class="inc-head">
      <div>
        <div class="kicker">Desempeño y trazabilidad</div>
        <h1>${tab === 'skills' ? 'Competencias y evidencias' : tab === 'hist' ? 'Historial inmutable' : 'Logros y Tarjeta LinkedIn'}</h1>
      </div>
      <div class="seg-tabs" role="tablist" aria-label="Secciones de desempeño">
        <a role="tab" aria-selected="${tab === 'skills'}" class="seg-tab ${tab === 'skills' ? 'active' : ''}" href="#/progress">Competencias</a>
        <a role="tab" aria-selected="${tab === 'hist'}" class="seg-tab ${tab === 'hist' ? 'active' : ''}" href="#/progress/historial">Historial</a>
        <a role="tab" aria-selected="${tab === 'linkedin'}" class="seg-tab ${tab === 'linkedin' ? 'active' : ''}" href="#/progress/linkedin">Logros y LinkedIn</a>
      </div>
    </div>
  `;
}

function renderRadarSvg(stats: readonly CompetencyStat[]): string {
  const cx = 190;
  const cy = 165;
  const R = 108;
  const n = stats.length;
  const pt = (idx: number, radius: number): [number, number] => {
    const ang = -Math.PI / 2 + (idx * 2 * Math.PI) / n;
    return [cx + radius * Math.cos(ang), cy + radius * Math.sin(ang)];
  };

  const rings = [25, 50, 75, 100].map((pct) => {
    const pts = stats
      .map((_, i) => pt(i, (R * pct) / 100).map((v) => v.toFixed(1)).join(','))
      .join(' ');
    return `<polygon points="${pts}" fill="none" stroke="#DCE4E0" stroke-width="1"/>`;
  });

  const axes = stats.map((_, i) => {
    const [x, y] = pt(i, R);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#DCE4E0" stroke-width="1"/>`;
  });

  const dataPts = stats.map((g, i) => pt(i, (R * (g.score ?? 0)) / 100));
  const poly = dataPts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');

  const labels = stats.map((g, i) => {
    const [x, y] = pt(i, R + 22);
    const anchor = Math.abs(x - cx) < 10 ? 'middle' : x > cx ? 'start' : 'end';
    return `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="${anchor}" font-size="11" font-weight="600" fill="#172620">${esc(g.short)}</text>`;
  });

  const dots = dataPts
    .map((p, i) =>
      stats[i].score !== null
        ? `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4.5" fill="#235C47"/>`
        : '',
    )
    .join('');

  return `
    <svg viewBox="0 0 380 330" class="radar-svg" role="img" aria-label="Gráfico radar de 8 competencias">
      ${rings.join('')}
      ${axes.join('')}
      <polygon points="${poly}" fill="rgba(35,92,71,0.22)" stroke="#235C47" stroke-width="2"/>
      ${dots}
      ${labels.join('')}
    </svg>
  `;
}

function renderSkillsView(): string {
  const s = getAppState();
  if (!can('feedback')) {
    return `
      ${renderSubnav('skills')}
      <section class="card">
        <h2>Evidencias de desempeño</h2>
        <p class="muted">Registrado · resultados reservados para investigación mientras el Modo Investigación está activo.</p>
      </section>
    `;
  }

  const stats = computeCompetencyStats(s);
  const rank = computeMeritRank(s);
  const streak = computeBankStreak(s);

  return `
    ${renderSubnav('skills')}

    ${
      can('game')
        ? `
      <section class="card">
        <div class="row between">
          <div>
            <div class="kicker">Rango por mérito</div>
            <h2>${esc(rank.name)}</h2>
          </div>
          <span class="chip gold mono">${streak} racha activa</span>
        </div>
        <div class="grid-2-eq">
          <div>
            <small class="muted">Expedientes distintos sin ayuda</small>
            <div class="row between">
              <b class="mono">${rank.bank}/${rank.bankTotal}</b>
              <span class="mono muted">${Math.round((rank.bank / rank.bankTotal) * 100)}%</span>
            </div>
            <div class="prog-track"><div class="prog-fill" style="width:${(rank.bank / rank.bankTotal) * 100}%"></div></div>
          </div>
          <div>
            <small class="muted">Etapas DAM distintas sin ayuda</small>
            <div class="row between">
              <b class="mono">${rank.dam}/${rank.damTotal}</b>
              <span class="mono muted">${Math.round((rank.dam / rank.damTotal) * 100)}%</span>
            </div>
            <div class="prog-track"><div class="prog-fill" style="width:${(rank.dam / rank.damTotal) * 100}%"></div></div>
          </div>
        </div>
        <p class="muted">
          ${
            rank.next
              ? `Siguiente hito: <b>${esc(rank.next.name)}</b> · faltan ${Math.max(0, rank.next.minBank - rank.bank)} expedientes y ${Math.max(0, rank.next.minDam - rank.dam)} etapas DAM.`
              : 'Rango máximo alcanzado. Mantén la precisión autónoma.'
          }
        </p>
      </section>
    `
        : ''
    }

    <div class="val-split">
      <section class="card">
        <div class="kicker">Perfil visual</div>
        <h2>Radar de 8 competencias</h2>
        <p class="muted">Indicadores internos de entrenamiento basados en evidencias autónomas; no constituye certificación laboral oficial.</p>
        ${renderRadarSvg(stats)}
      </section>

      <section class="card">
        <div class="kicker">Tablero de evidencias</div>
        <h2>Desglose por competencia</h2>
        <small class="muted">Criterio interno: al menos 3 evidencias distintas conformes sin ayudas.</small>
        <div class="val-cascade">
          ${stats
            .map((g) => {
              const evalLabel = `${g.n} ${g.n === 1 ? 'evaluada' : 'evaluadas'}`;
              const statusBadge =
                g.n < 3
                  ? `<span class="chip gold">Faltan ${3 - g.n} ${3 - g.n === 1 ? 'operación' : 'operaciones'}</span>`
                  : g.accredited
                    ? '<span class="chip ok">Criterio interno alcanzado</span>'
                    : '<span class="chip">En desarrollo</span>';
              return `
              <div class="ev-line">
                <div class="row between">
                  <b>${esc(g.group)}</b>
                  <span class="mono muted">${g.score === null ? '—' : `${g.score}%`} · ${evalLabel}</span>
                </div>
                <div class="prog-track" role="progressbar" aria-label="${esc(g.group)}" aria-valuenow="${g.score ?? 0}" aria-valuemin="0" aria-valuemax="100">
                  <div class="prog-fill" style="width:${g.score ?? 0}%"></div>
                </div>
                <div class="row between">
                  <small class="muted">${g.aut} autónomas conformes</small>
                  ${statusBadge}
                </div>
              </div>
            `;
            })
            .join('')}
        </div>
      </section>
    </div>

    <section class="card">
      <h3>Sellos de desempeño</h3>
      <div class="row">
        <span class="chip">Asistido</span>
        <span class="chip gold">Autónomo</span>
        <span class="chip ok">Bajo plazo</span>
      </div>
      <p class="muted"><b>Autónomo</b> distingue intentos conformes sin pistas ni glosario; <b>Bajo plazo</b> se añade cuando se completa dentro del tiempo en Turno profesional o Desafío.</p>
    </section>
  `;
}

function renderHistoryTable(title: string, rows: readonly AttemptRecord[]): string {
  const showScore = can('feedback');
  return `
    <section class="card">
      <div class="row between">
        <h2>${esc(title)}</h2>
        <span class="chip mono">${rows.length} ${rows.length === 1 ? 'registro' : 'registros'}</span>
      </div>
      ${
        rows.length === 0
          ? '<p class="muted">Aún no hay intentos registrados en este módulo.</p>'
          : `
        <div class="ct-table-wrap">
          <table class="ct-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Código / Operación</th>
                <th>Modo</th>
                <th>Resultado</th>
                <th>Tiempo</th>
              </tr>
            </thead>
            <tbody>
              ${[...rows]
                .reverse()
                .slice(0, 40)
                .map(
                  (r) => `
                <tr>
                  <td class="mono">${esc(r.date.slice(0, 16).replace('T', ' '))}</td>
                  <td><b>${esc(r.id)}</b> · ${esc(r.title)}${r.isFirstAttempt ? ' <span class="chip">1.er intento</span>' : ''}</td>
                  <td>${esc(r.mode)}</td>
                  <td>${
                    !showScore || r.researchMode
                      ? '<span class="chip">Registrado</span>'
                      : `<span class="chip ${r.ok ? 'ok' : r.critical ? 'err' : 'gold'}">${r.accuracy}% · ${esc(sealOf(r))}</span>`
                  }</td>
                  <td class="mono">${r.seconds}s</td>
                </tr>
              `,
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `
      }
    </section>
  `;
}

function renderHistoryView(): string {
  const s = getAppState();
  const pid = s.prefs.participantId;
  return `
    ${renderSubnav('hist')}
    <p class="muted">Cada intento conserva su registro inmutable (participante: <code class="mono">${esc(pid || 'default')}</code>). Las repeticiones no sobrescriben intentos anteriores.</p>
    ${renderHistoryTable('Expedientes del banco', ownRecords(s.bankHistory, pid))}
    ${renderHistoryTable('Academia (variantes procedurales)', ownRecords(s.academy.records, pid))}
    ${renderHistoryTable('Operación integral DAM y Taller', ownRecords(s.studio.attempts, pid))}
  `;
}

export function drawLinkedInCardCanvas(): HTMLCanvasElement | null {
  if (!can('game') || typeof document === 'undefined') return null;
  const s = getAppState();
  const rank = computeMeritRank(s);
  const stats = computeCompetencyStats(s);
  const streak = computeBankStreak(s);

  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 1200;
  const x = canvas.getContext('2d');
  if (!x) return null;

  x.fillStyle = '#102D25';
  x.fillRect(0, 0, 1200, 1200);
  x.strokeStyle = '#416757';
  x.lineWidth = 3;
  x.strokeRect(38, 38, 1124, 1124);

  const text = (
    str: string,
    y: number,
    size: number,
    color = '#FFFFFF',
    weight = '700',
  ) => {
    x.fillStyle = color;
    x.font = `${weight} ${size}px Manrope, Inter, system-ui, sans-serif`;
    x.fillText(str, 76, y);
  };

  text('CARLES TRADE · OPERATIONS STUDIO · GRUPO JÜRGEN', 112, 24, '#B6D8C6', '700');
  text(s.prefs.name.trim() || 'Operador CarlesTrade', 190, 52, '#FFFFFF', '800');
  text(`RANGO POR MÉRITO · ${rank.name.toUpperCase()}`, 262, 32, '#E5C17B', '700');
  text(
    `${rank.bank}/${rank.bankTotal} expedientes distintos conformes sin ayuda`,
    330,
    30,
    '#EAF2EE',
    '600',
  );
  text(
    `${rank.dam}/${rank.damTotal} etapas DAM conformes · Racha activa: ${streak}`,
    385,
    28,
    '#B6D8C6',
    '600',
  );
  text(
    `${stats.filter((g) => g.accredited).length}/${stats.length} competencias con criterio interno alcanzado`,
    455,
    28,
    '#FFFFFF',
    '700',
  );

  const top = stats
    .filter((g) => g.n > 0)
    .sort((a, b) => b.aut - a.aut || (b.score ?? 0) - (a.score ?? 0))
    .slice(0, 5);

  if (top.length === 0) {
    text('Aún sin competencias evaluadas en este perfil.', 560, 26, '#B6D8C6', '500');
  } else {
    top.forEach((g, i) => {
      const y = 550 + i * 92;
      const evalLbl = `${g.n} ${g.n === 1 ? 'evaluada' : 'evaluadas'}`;
      text(`${g.group} · ${evalLbl} · ${g.score ?? 0}%`, y, 25, '#FFFFFF', '600');
      x.fillStyle = '#244A3D';
      x.fillRect(76, y + 18, 1048, 12);
      x.fillStyle = '#B6D8C6';
      x.fillRect(76, y + 18, (1048 * (g.score ?? 0)) / 100, 12);
    });
  }

  text(
    `Simulación educativa · No constituye certificación oficial · v${APP_VERSION}`,
    1118,
    22,
    '#B6D8C6',
    '500',
  );
  return canvas;
}

export function buildLinkedInPostText(): string {
  const s = getAppState();
  const rank = computeMeritRank(s);
  const stats = computeCompetencyStats(s);
  const streak = computeBankStreak(s);
  const accCount = stats.filter((g) => g.accredited).length;

  return `Entrené en CarlesTrade · Operations Studio (Grupo Jürgen). Rango por mérito: ${rank.name}. Expedientes conformes sin ayuda: ${rank.bank}/${rank.bankTotal}; Operación integral DAM: ${rank.dam}/${rank.damTotal} etapas; Competencias con criterio interno: ${accCount}/${stats.length}; Racha activa: ${streak}. #ComercioExterior #Aduanas #Incoterms`;
}

function renderLinkedInView(): string {
  if (!can('game')) {
    return `
      ${renderSubnav('linkedin')}
      <section class="card">
        <h1>Publicación deshabilitada</h1>
        <p class="muted">Los logros y la tarjeta para LinkedIn están ocultos mientras permanece activo el Modo Investigación.</p>
      </section>
    `;
  }

  const s = getAppState();
  const achs = computeAchievements(s);
  const unlocked = achs.filter((a) => a.unlocked).length;
  const postText = buildLinkedInPostText();

  return `
    ${renderSubnav('linkedin')}

    <section class="card">
      <div class="row between">
        <div>
          <div class="kicker">Hitos de entrenamiento</div>
          <h2>Logros (${unlocked}/${achs.length})</h2>
        </div>
      </div>
      <div class="inc-case-grid">
        ${achs
          .map(
            (a) => `
          <article class="card ${a.unlocked ? 'ach-unlocked' : 'ach-locked'}">
            <div class="row between">
              <b>${esc(a.title)}</b>
              <span class="chip ${a.unlocked ? 'ok' : ''}">${a.unlocked ? '✓ Logrado' : 'Pendiente'}</span>
            </div>
            <p class="muted">${esc(a.description)}</p>
          </article>
        `,
          )
          .join('')}
      </div>
    </section>

    <section class="card">
      <div class="kicker">Perfil profesional · PNG 1200×1200</div>
      <h2>Tarjeta compartible para LinkedIn</h2>
      <p class="muted">Generada localmente en tu navegador con tus evidencias actuales. Puedes configurar tu nombre en <a href="#/system">Configuración</a>.</p>
      <div class="row">
        <button type="button" class="btn primary" data-prog-action="download-card">Descargar tarjeta PNG (1200×1200)</button>
        <button type="button" class="btn" data-prog-action="copy-post">Copiar texto sugerido</button>
        ${copiedNotice ? `<span class="chip ok">${esc(copiedNotice)}</span>` : ''}
      </div>
      <div class="inc-trap-box">
        <b>Texto sugerido:</b><br>
        <span>${esc(postText)}</span>
      </div>
    </section>
  `;
}

export function renderProgressView(param?: string): string {
  if (param === 'historial') return renderHistoryView();
  if (param === 'linkedin') return renderLinkedInView();
  return renderSkillsView();
}

export function handleProgressClick(
  target: HTMLElement,
  rerender: () => void,
): boolean {
  const btn = target.closest<HTMLElement>('[data-prog-action]');
  if (!btn) return false;
  const action = btn.dataset.progAction;

  if (action === 'download-card') {
    const canvas = drawLinkedInCardCanvas();
    if (!canvas) return true;
    const link = document.createElement('a');
    link.download = `CarlesTrade_v${APP_VERSION}_card.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    return true;
  }

  if (action === 'copy-post') {
    const text = buildLinkedInPostText();
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
    }
    copiedNotice = 'Texto copiado al portapapeles';
    rerender();
    return true;
  }

  return false;
}
