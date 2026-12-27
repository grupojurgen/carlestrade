/**
 * Calculadora aritmética auxiliar flotante.
 * Siempre abre vacía y usa evaluador aritmético seguro (sin eval).
 */
export function evaluateArithmetic(expr: string): number | null {
  const clean = expr.replace(/,/g, '').replace(/×/g, '*').replace(/÷/g, '/').trim();
  if (!clean || !/^[0-9+\-*/().\s]+$/.test(clean)) return null;

  const tokens: string[] = [];
  let i = 0;
  while (i < clean.length) {
    const ch = clean[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < clean.length && /[0-9.]/.test(clean[i])) {
        num += clean[i++];
      }
      if (num.split('.').length > 2) return null;
      tokens.push(num);
      continue;
    }
    if ('+-*/()'.includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    return null;
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpr(): number {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parseFactor();
      if (op === '/' && right === 0) return Number.NaN;
      left = op === '*' ? left * right : left / right;
    }
    return left;
  }

  function parseFactor(): number {
    if (peek() === '+') {
      consume();
      return parseFactor();
    }
    if (peek() === '-') {
      consume();
      return -parseFactor();
    }
    if (peek() === '(') {
      consume();
      const val = parseExpr();
      if (consume() !== ')') return Number.NaN;
      return val;
    }
    const tok = consume();
    if (!tok) return Number.NaN;
    const n = Number(tok);
    return Number.isFinite(n) ? n : Number.NaN;
  }

  const result = parseExpr();
  if (pos !== tokens.length || !Number.isFinite(result)) return null;
  return Math.round((result + Number.EPSILON) * 1e6) / 1e6;
}

const MODAL_ID = 'ct-floating-calc';

export function closeFloatingCalc(): void {
  document.getElementById(MODAL_ID)?.remove();
}

export function openFloatingCalc(): void {
  closeFloatingCalc();
  const wrap = document.createElement('div');
  wrap.id = MODAL_ID;
  wrap.className = 'float-calc';
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-label', 'Calculadora auxiliar');

  wrap.innerHTML = `
    <div class="float-calc-head">
      <b>Calculadora auxiliar</b>
      <button type="button" class="pill-btn" data-calc-close aria-label="Cerrar calculadora">✕</button>
    </div>
    <input
      type="text"
      class="float-calc-display mono"
      id="ct-calc-input"
      placeholder="0"
      autocomplete="off"
      aria-label="Expresión aritmética"
    />
    <div class="float-calc-res mono" id="ct-calc-res"></div>
    <div class="float-calc-grid">
      ${['7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', '0', '.', '(', '+', ')', 'C', '⌫', '=']
        .map(
          (k) =>
            `<button type="button" class="btn mono float-calc-key ${k === '=' ? 'primary' : ''}" data-calc-key="${k}">${k}</button>`,
        )
        .join('')}
    </div>
  `;

  document.body.appendChild(wrap);
  const input = wrap.querySelector<HTMLInputElement>('#ct-calc-input')!;
  const resEl = wrap.querySelector<HTMLElement>('#ct-calc-res')!;
  input.focus();

  const compute = (commit: boolean) => {
    const val = evaluateArithmetic(input.value);
    if (val === null) {
      resEl.textContent = input.value.trim() ? 'Expresión incompleta' : '';
      return;
    }
    const formatted = String(val);
    resEl.textContent = `= ${val.toLocaleString('en-US', { maximumFractionDigits: 6 })}`;
    if (commit) {
      input.value = formatted;
    }
  };

  input.addEventListener('input', () => compute(false));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      compute(true);
    } else if (e.key === 'Escape') {
      closeFloatingCalc();
    }
  });

  wrap.addEventListener('click', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLElement)) return;
    if (t.closest('[data-calc-close]')) {
      closeFloatingCalc();
      return;
    }
    const keyBtn = t.closest<HTMLElement>('[data-calc-key]');
    if (!keyBtn) return;
    const k = keyBtn.dataset.calcKey ?? '';
    if (k === 'C') {
      input.value = '';
      resEl.textContent = '';
    } else if (k === '⌫') {
      input.value = input.value.slice(0, -1);
      compute(false);
    } else if (k === '=') {
      compute(true);
    } else {
      input.value += k;
      compute(false);
    }
    input.focus();
  });
}
