const PRINT_STAGE_ID = 'ct-print-stage';
const PRINT_PAGE_STYLE_ID = 'ct-print-page-rule';
const PRINT_BODY_CLASS = 'ct-printing-paper';

export function cleanupPrintStage(): void {
  if (typeof document === 'undefined') return;
  document.body?.classList.remove(PRINT_BODY_CLASS);
  document.getElementById(PRINT_STAGE_ID)?.remove();
  document.getElementById(PRINT_PAGE_STYLE_ID)?.remove();
}

/**
 * Aísla únicamente la(s) hoja(s) A4 activa(s) dentro de #ct-print-stage y activa
 * body.ct-printing-paper para que @media print oculte toda la aplicación de fondo.
 */
export function preparePrintStage(sourceRoot?: HTMLElement | null): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  cleanupPrintStage();

  const root =
    sourceRoot ??
    document.querySelector<HTMLElement>('#ct-doc-expand-modal .ppr-stage') ??
    document.querySelector<HTMLElement>('.st-pane-viewer .ppr-stage');

  const sheets = root
    ? Array.from(root.querySelectorAll<HTMLElement>('.a4-sheet'))
    : [];
  if (sheets.length === 0 && root?.classList.contains('a4-sheet')) {
    sheets.push(root);
  }
  if (sheets.length === 0) return null;

  const pageStyle = document.createElement('style');
  pageStyle.id = PRINT_PAGE_STYLE_ID;
  pageStyle.textContent = '@page { size: A4 portrait; margin: 10mm; }';
  document.head.appendChild(pageStyle);

  const stage = document.createElement('div');
  stage.id = PRINT_STAGE_ID;
  stage.setAttribute('aria-hidden', 'true');
  for (const sh of sheets) {
    stage.appendChild(sh.cloneNode(true));
  }
  document.body.appendChild(stage);
  document.body.classList.add(PRINT_BODY_CLASS);
  return stage;
}

export function printActivePaper(sourceRoot?: HTMLElement | null): boolean {
  const stage = preparePrintStage(sourceRoot);
  if (!stage) {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
    return false;
  }

  const onAfterPrint = () => {
    window.removeEventListener('afterprint', onAfterPrint);
    cleanupPrintStage();
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('afterprint', onAfterPrint, { once: true });
    if (typeof window.print === 'function') {
      window.print();
    }
  }
  return true;
}
