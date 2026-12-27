import { normText } from '../../core/bankEngine';
import { glossaryBaseTerms } from '../../data';
import type { GlossaryTerm } from '../../data/schemas/glossary';
import { can, getAppState, saveAppState } from '../../state/appState';
import { esc } from '../../ui/escape';

const CATEGORIES = [
  'Aduanas',
  'Clasificación y origen',
  'Documentación',
  'Finanzas',
  'Incoterms y comercio',
  'Logística',
  'Tecnología',
  'Transporte marítimo',
  'Tributación y valoración',
] as const;

const PAGE_SIZE = 24;

interface GlossaryUiState {
  q: string;
  cat: string;
  source: 'all' | 'base' | 'custom';
  letter: string;
  page: number;
  showForm: boolean;
  editId: string | null;
  formEs: string;
  formEn: string;
  formCat: string;
  formDef: string;
  notice: string;
}

const ui: GlossaryUiState = {
  q: '',
  cat: 'all',
  source: 'all',
  letter: 'all',
  page: 0,
  showForm: false,
  editId: null,
  formEs: '',
  formEn: '',
  formCat: 'Aduanas',
  formDef: '',
  notice: '',
};

export function filterGlossaryTerms(
  allTerms: readonly GlossaryTerm[],
  opts: { q: string; cat: string; source: 'all' | 'base' | 'custom'; letter: string },
): GlossaryTerm[] {
  const q = normText(opts.q);
  return allTerms
    .filter((t) => {
      const isCustom = t.id.startsWith('custom-');
      if (opts.source === 'base' && isCustom) return false;
      if (opts.source === 'custom' && !isCustom) return false;
      if (opts.cat !== 'all' && t.cat !== opts.cat) return false;
      if (opts.letter !== 'all') {
        const first = normText(t.es).charAt(0).toUpperCase();
        if (first !== opts.letter) return false;
      }
      if (
        q &&
        !normText(t.es).includes(q) &&
        !normText(t.en).includes(q) &&
        !normText(t.def).includes(q) &&
        !normText(t.cat).includes(q)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => a.es.localeCompare(b.es, 'es', { sensitivity: 'base' }));
}

export function renderGlossaryView(): string {
  if (!can('glossary')) {
    return `
      <section class="card">
        <div class="kicker">Evaluación controlada</div>
        <h1>Glosario no disponible durante el Modo Investigación</h1>
        <p class="muted">La consulta de glosario está deshabilitada mientras permanece activa la evaluación controlada.</p>
      </section>
    `;
  }

  const custom = getAppState().customGlossary;
  const all = [...glossaryBaseTerms, ...custom];
  const filtered = filterGlossaryTerms(all, ui);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(ui.page, totalPages - 1);
  const slice = filtered.slice(
    safePage * PAGE_SIZE,
    safePage * PAGE_SIZE + PAGE_SIZE,
  );
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

  return `
    <div class="inc-head">
      <div>
        <div class="kicker">Biblioteca técnica bilingüe · ${glossaryBaseTerms.length} base + ${custom.length} propios</div>
        <h1>Glosario EN / ES de Comercio Exterior</h1>
      </div>
      <button type="button" class="btn primary" data-gl-action="toggle-form">
        ${ui.showForm ? 'Cerrar formulario' : '+ Agregar término propio'}
      </button>
    </div>

    ${
      ui.showForm
        ? `
      <section class="card">
        <h3>${ui.editId ? 'Editar término propio' : 'Nuevo término personalizado'}</h3>
        ${ui.notice ? `<div class="inc-alert">${esc(ui.notice)}</div>` : ''}
        <div class="val-form-grid">
          <div class="field">
            <label for="gl-es">Término en español</label>
            <input id="gl-es" type="text" data-gl-form="es" value="${esc(ui.formEs)}" placeholder="Ej. Aforo físico" />
          </div>
          <div class="field">
            <label for="gl-en">Término en inglés</label>
            <input id="gl-en" type="text" data-gl-form="en" value="${esc(ui.formEn)}" placeholder="Ej. Physical inspection" />
          </div>
          <div class="field">
            <label for="gl-cat">Categoría</label>
            <select id="gl-cat" data-gl-form="cat">
              ${CATEGORIES.map((c) => `<option value="${c}" ${ui.formCat === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field">
          <label for="gl-def">Definición operativa</label>
          <input id="gl-def" type="text" data-gl-form="def" value="${esc(ui.formDef)}" placeholder="Definición clara y concisa..." />
        </div>
        <div class="row">
          <button type="button" class="btn primary" data-gl-action="save-term">Guardar término</button>
          <button type="button" class="btn" data-gl-action="cancel-form">Cancelar</button>
        </div>
      </section>
    `
        : ''
    }

    <section class="card">
      <div class="bank-filters">
        <div class="field">
          <label for="gl-q">Buscar (ES / EN / definición)</label>
          <input id="gl-q" type="text" data-gl-filter="q" value="${esc(ui.q)}" placeholder="Ej. B/L, FOB, drawback, levante, demurrage..." autocomplete="off" />
        </div>
        <div class="field">
          <label for="gl-cat-f">Categoría</label>
          <select id="gl-cat-f" data-gl-filter="cat">
            <option value="all">Todas (${CATEGORIES.length})</option>
            ${CATEGORIES.map((c) => `<option value="${c}" ${ui.cat === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="gl-src">Origen</label>
          <select id="gl-src" data-gl-filter="source">
            <option value="all" ${ui.source === 'all' ? 'selected' : ''}>Todos (${all.length})</option>
            <option value="base" ${ui.source === 'base' ? 'selected' : ''}>Base (${glossaryBaseTerms.length})</option>
            <option value="custom" ${ui.source === 'custom' ? 'selected' : ''}>Mis términos (${custom.length})</option>
          </select>
        </div>
      </div>

      <div class="gl-letters" role="group" aria-label="Filtrar por letra inicial">
        <button type="button" class="pill-btn ${ui.letter === 'all' ? 'active' : ''}" data-gl-action="letter" data-letter="all">Todas</button>
        ${letters
          .map(
            (l) =>
              `<button type="button" class="pill-btn ${ui.letter === l ? 'active' : ''}" data-gl-action="letter" data-letter="${l}">${l}</button>`,
          )
          .join('')}
      </div>

      <div class="row between">
        <span class="muted">${filtered.length} ${filtered.length === 1 ? 'término encontrado' : 'términos encontrados'}</span>
        ${
          ui.q || ui.cat !== 'all' || ui.letter !== 'all' || ui.source !== 'all'
            ? '<button type="button" class="btn" data-gl-action="clear">Limpiar filtros</button>'
            : ''
        }
      </div>
    </section>

    <section class="inc-case-grid" aria-label="Términos del glosario">
      ${
        slice.length === 0
          ? '<div class="card" style="grid-column:1/-1"><b>Sin coincidencias</b><p class="muted">Prueba con otro término o limpia los filtros.</p></div>'
          : slice
              .map((t) => {
                const isCustom = t.id.startsWith('custom-');
                return `
                <article class="card">
                  <div class="row between">
                    <span class="chip">${esc(t.cat)}</span>
                    ${isCustom ? '<span class="chip gold">Propio</span>' : ''}
                  </div>
                  <h3>${esc(t.es)}</h3>
                  <p class="mono inc-route">${esc(t.en)}</p>
                  <p class="muted">${esc(t.def)}</p>
                  ${
                    isCustom
                      ? `
                    <div class="row">
                      <button type="button" class="btn" data-gl-action="edit-term" data-id="${esc(t.id)}">Editar</button>
                      <button type="button" class="btn danger" data-gl-action="delete-term" data-id="${esc(t.id)}">Eliminar</button>
                    </div>
                  `
                      : ''
                  }
                </article>
              `;
              })
              .join('')
      }
    </section>

    ${
      totalPages > 1
        ? `
      <div class="row between">
        <button type="button" class="btn" data-gl-action="page" data-page="${safePage - 1}" ${safePage === 0 ? 'disabled' : ''}>← Anterior</button>
        <span class="mono muted">Página ${safePage + 1} de ${totalPages}</span>
        <button type="button" class="btn" data-gl-action="page" data-page="${safePage + 1}" ${safePage + 1 >= totalPages ? 'disabled' : ''}>Siguiente →</button>
      </div>
    `
        : ''
    }
  `;
}

export function handleGlossaryClick(
  target: HTMLElement,
  rerender: () => void,
): boolean {
  const btn = target.closest<HTMLElement>('[data-gl-action]');
  if (!btn) return false;
  const action = btn.dataset.glAction;

  if (action === 'toggle-form') {
    ui.showForm = !ui.showForm;
    ui.editId = null;
    ui.notice = '';
    rerender();
    return true;
  }
  if (action === 'cancel-form') {
    ui.showForm = false;
    ui.editId = null;
    ui.formEs = '';
    ui.formEn = '';
    ui.formDef = '';
    ui.notice = '';
    rerender();
    return true;
  }
  if (action === 'save-term') {
    const es = ui.formEs.trim();
    const en = ui.formEn.trim();
    const def = ui.formDef.trim();
    if (!es || !en || def.length < 5) {
      ui.notice = 'Completa el término en español, en inglés y una definición de al menos 5 caracteres.';
      rerender();
      return true;
    }
    const s = getAppState();
    if (ui.editId) {
      s.customGlossary = s.customGlossary.map((t) =>
        t.id === ui.editId ? { ...t, es, en, cat: ui.formCat, def } : t,
      );
    } else {
      s.customGlossary.push({
        id: `custom-${Date.now()}`,
        p: 0,
        cat: ui.formCat,
        es,
        en,
        def,
      });
    }
    saveAppState(s);
    ui.showForm = false;
    ui.editId = null;
    ui.formEs = '';
    ui.formEn = '';
    ui.formDef = '';
    ui.notice = '';
    rerender();
    return true;
  }
  if (action === 'edit-term') {
    const id = btn.dataset.id;
    const found = getAppState().customGlossary.find((t) => t.id === id);
    if (found) {
      ui.showForm = true;
      ui.editId = found.id;
      ui.formEs = found.es;
      ui.formEn = found.en;
      ui.formCat = found.cat;
      ui.formDef = found.def;
      ui.notice = '';
      rerender();
    }
    return true;
  }
  if (action === 'delete-term') {
    const id = btn.dataset.id;
    const s = getAppState();
    s.customGlossary = s.customGlossary.filter((t) => t.id !== id);
    saveAppState(s);
    rerender();
    return true;
  }
  if (action === 'letter') {
    ui.letter = btn.dataset.letter || 'all';
    ui.page = 0;
    rerender();
    return true;
  }
  if (action === 'page') {
    ui.page = Math.max(0, Number(btn.dataset.page) || 0);
    rerender();
    return true;
  }
  if (action === 'clear') {
    ui.q = '';
    ui.cat = 'all';
    ui.source = 'all';
    ui.letter = 'all';
    ui.page = 0;
    rerender();
    return true;
  }
  return false;
}

export function handleGlossaryInput(
  target: HTMLElement,
  rerender: () => void,
): boolean {
  const formKey = target.dataset.glForm;
  if (
    formKey &&
    (target instanceof HTMLInputElement || target instanceof HTMLSelectElement)
  ) {
    if (formKey === 'es') ui.formEs = target.value;
    else if (formKey === 'en') ui.formEn = target.value;
    else if (formKey === 'cat') ui.formCat = target.value;
    else if (formKey === 'def') ui.formDef = target.value;
    return true;
  }

  const filterKey = target.dataset.glFilter;
  if (
    filterKey &&
    (target instanceof HTMLInputElement || target instanceof HTMLSelectElement)
  ) {
    if (filterKey === 'q') ui.q = target.value;
    else if (filterKey === 'cat') ui.cat = target.value;
    else if (filterKey === 'source') {
      ui.source = (target.value as GlossaryUiState['source']) || 'all';
    }
    ui.page = 0;
    rerender();
    if (filterKey === 'q') {
      const el = document.getElementById('gl-q') as HTMLInputElement | null;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    }
    return true;
  }
  return false;
}
