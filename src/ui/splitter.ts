import { esc } from './escape';

export type SplitScope = 'bank' | 'studio';

const MIN_PCT = 28;
const MAX_PCT = 72;
const DEFAULT_PCT = 55;

const ratios: Record<SplitScope, number> = {
  bank: DEFAULT_PCT,
  studio: DEFAULT_PCT,
};

export function clampSplitPct(pct: number): number {
  if (!Number.isFinite(pct)) return DEFAULT_PCT;
  return Math.min(MAX_PCT, Math.max(MIN_PCT, Math.round(pct * 10) / 10));
}

export function getSplitPct(scope: SplitScope): number {
  return ratios[scope] ?? DEFAULT_PCT;
}

export function applySplitPctToDom(scope: SplitScope, nextPct: number): number {
  const clamped = clampSplitPct(nextPct);
  ratios[scope] = clamped;

  if (typeof document !== 'undefined') {
    const root = document.querySelector<HTMLElement>(
      `[data-split-root="${scope}"]`,
    );
    if (root) {
      root.style.setProperty('--split-left', `${clamped}%`);
    }
    const sep = document.querySelector<HTMLElement>(
      `[data-splitter="${scope}"]`,
    );
    if (sep) {
      sep.setAttribute('aria-valuenow', String(Math.round(clamped)));
    }
  }
  return clamped;
}

export function handleSplitterKey(
  scope: SplitScope,
  key: string,
  shiftKey = false,
): number | null {
  const step = shiftKey ? 5 : 2;
  const cur = getSplitPct(scope);
  if (key === 'ArrowLeft') return applySplitPctToDom(scope, cur - step);
  if (key === 'ArrowRight') return applySplitPctToDom(scope, cur + step);
  if (key === 'Home') return applySplitPctToDom(scope, MIN_PCT);
  if (key === 'End') return applySplitPctToDom(scope, MAX_PCT);
  if (key === 'Enter') return applySplitPctToDom(scope, DEFAULT_PCT);
  return null;
}

export function renderSplitterHtml(
  scope: SplitScope,
  label = 'Divisor entre visor documental y ficha de trabajo',
): string {
  const pct = Math.round(getSplitPct(scope));
  return `
    <div
      class="st-splitter"
      role="separator"
      aria-orientation="vertical"
      aria-label="${esc(label)}"
      aria-valuemin="${MIN_PCT}"
      aria-valuemax="${MAX_PCT}"
      aria-valuenow="${pct}"
      tabindex="0"
      data-splitter="${scope}"
      title="Arrastra o usa ← → para ajustar paneles (Enter o doble clic: 55/45)"
    >
      <span class="st-splitter-grip" aria-hidden="true"></span>
    </div>
  `;
}

export function capturePaneScrolls(): Map<string, number> {
  const snap = new Map<string, number>();
  if (typeof document === 'undefined') return snap;
  document
    .querySelectorAll<HTMLElement>('[data-scroll-pane]')
    .forEach((el) => {
      const id = el.dataset.scrollPane;
      if (id) snap.set(id, el.scrollTop);
    });
  return snap;
}

export function restorePaneScrolls(snap: ReadonlyMap<string, number>): void {
  if (typeof document === 'undefined' || snap.size === 0) return;
  document
    .querySelectorAll<HTMLElement>('[data-scroll-pane]')
    .forEach((el) => {
      const id = el.dataset.scrollPane;
      if (id && snap.has(id)) {
        el.scrollTop = snap.get(id)!;
      }
    });
}

let listenersAttached = false;

export function initSplitterListeners(): void {
  if (listenersAttached || typeof document === 'undefined') return;
  listenersAttached = true;

  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLElement)) return;
    const sep = t.closest<HTMLElement>('[data-splitter]');
    if (!sep) return;
    const scope = sep.dataset.splitter as SplitScope | undefined;
    if (scope !== 'bank' && scope !== 'studio') return;
    const updated = handleSplitterKey(scope, e.key, e.shiftKey);
    if (updated !== null) {
      e.preventDefault();
    }
  });

  document.addEventListener('dblclick', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLElement)) return;
    const sep = t.closest<HTMLElement>('[data-splitter]');
    if (!sep) return;
    const scope = sep.dataset.splitter as SplitScope | undefined;
    if (scope === 'bank' || scope === 'studio') {
      applySplitPctToDom(scope, DEFAULT_PCT);
    }
  });

  document.addEventListener('pointerdown', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLElement)) return;
    const sep = t.closest<HTMLElement>('[data-splitter]');
    if (!sep) return;
    const scope = sep.dataset.splitter as SplitScope | undefined;
    if (scope !== 'bank' && scope !== 'studio') return;
    const root = sep.closest<HTMLElement>(`[data-split-root="${scope}"]`);
    if (!root) return;

    e.preventDefault();
    sep.focus();
    sep.setPointerCapture(e.pointerId);
    root.classList.add('is-dragging');

    const onMove = (ev: PointerEvent) => {
      const rect = root.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      applySplitPctToDom(scope, pct);
    };

    const onUp = (ev: PointerEvent) => {
      root.classList.remove('is-dragging');
      if (sep.hasPointerCapture(ev.pointerId)) {
        sep.releasePointerCapture(ev.pointerId);
      }
      sep.removeEventListener('pointermove', onMove);
      sep.removeEventListener('pointerup', onUp);
      sep.removeEventListener('pointercancel', onUp);
    };

    sep.addEventListener('pointermove', onMove);
    sep.addEventListener('pointerup', onUp);
    sep.addEventListener('pointercancel', onUp);
  });
}
