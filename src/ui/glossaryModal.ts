import { normText } from '../core/bankEngine';
import { glossaryBaseTerms } from '../data';
import { getAppState } from '../state/appState';
import { esc } from './escape';

const MODAL_ID = 'ct-glossary-modal';

export function closeGlossaryModal(): void {
  document.getElementById(MODAL_ID)?.remove();
}

export function openGlossaryModal(): void {
  closeGlossaryModal();
  const allTerms = [...glossaryBaseTerms, ...getAppState().customGlossary];

  const backdrop = document.createElement('div');
  backdrop.id = MODAL_ID;
  backdrop.className = 'modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', 'Glosario rápido EN / ES');

  backdrop.innerHTML = `
    <div class="modal-card">
      <div class="row between">
        <div>
          <div class="kicker">Consulta rápida · ${allTerms.length} términos</div>
          <h2>Glosario EN / ES</h2>
        </div>
        <button type="button" class="pill-btn" data-gl-close aria-label="Cerrar glosario">✕ Cerrar</button>
      </div>
      <div class="field">
        <label for="ct-gl-search">Buscar término en español o inglés</label>
        <input type="text" id="ct-gl-search" placeholder="Ej. B/L, demora, CIF, levante, drawback..." autocomplete="off" />
      </div>
      <div class="gl-modal-list" id="ct-gl-results"></div>
    </div>
  `;

  document.body.appendChild(backdrop);

  const search = backdrop.querySelector<HTMLInputElement>('#ct-gl-search')!;
  const listEl = backdrop.querySelector<HTMLElement>('#ct-gl-results')!;

  const renderList = (query: string) => {
    const q = normText(query);
    const matches = allTerms
      .filter(
        (t) =>
          !q ||
          normText(t.es).includes(q) ||
          normText(t.en).includes(q) ||
          normText(t.cat).includes(q) ||
          normText(t.def).includes(q),
      )
      .slice(0, 30);

    if (matches.length === 0) {
      listEl.innerHTML =
        '<p class="muted">Sin coincidencias para esa búsqueda.</p>';
      return;
    }
    listEl.innerHTML = matches
      .map(
        (t) => `
      <article class="gl-item">
        <div class="row between">
          <b>${esc(t.es)} <span class="muted">· ${esc(t.en)}</span></b>
          <span class="chip">${esc(t.cat)}</span>
        </div>
        <p class="muted">${esc(t.def)}</p>
      </article>
    `,
      )
      .join('');
  };

  renderList('');
  search.focus();

  search.addEventListener('input', () => renderList(search.value));
  backdrop.addEventListener('click', (e) => {
    if (
      e.target === backdrop ||
      (e.target instanceof HTMLElement && e.target.closest('[data-gl-close]'))
    ) {
      closeGlossaryModal();
    }
  });
  backdrop.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeGlossaryModal();
  });
}
