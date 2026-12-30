/**
 * Safe, zero-eval spreadsheet formula evaluator for Deck Chart & KPI data grids.
 * Supports: =SUM(a,b,...), =AVG(...), =MIN(...), =MAX(...), =PCT(part,total), =CAGR(start,end,years),
 * and basic arithmetic (+, -, *, /).
 */
export function evaluateSafeFormula(raw: string, rowValues: Record<string, number> = {}): number | null {
  const s = (raw || '').trim();
  if (!s.startsWith('=')) {
    const n = Number(s.replace(/[$,%\s,]/g, ''));
    return Number.isFinite(n) ? n : null;
  }
  const body = s.slice(1).trim();

  const parseArgList = (inner: string): number[] =>
    inner
      .split(',')
      .map((part) => {
        const key = part.trim();
        if (key in rowValues) return rowValues[key];
        const parsed = Number(key.replace(/[$,%\s]/g, ''));
        return Number.isFinite(parsed) ? parsed : NaN;
      })
      .filter((n) => Number.isFinite(n));

  const fnMatch = body.match(/^([A-Za-z]+)\(([^)]*)\)$/);
  if (fnMatch) {
    const fn = fnMatch[1].toUpperCase();
    const args = parseArgList(fnMatch[2]);
    if (args.length === 0) return null;
    switch (fn) {
      case 'SUM':
        return round2(args.reduce((a, b) => a + b, 0));
      case 'AVG':
      case 'AVERAGE':
        return round2(args.reduce((a, b) => a + b, 0) / args.length);
      case 'MIN':
        return round2(Math.min(...args));
      case 'MAX':
        return round2(Math.max(...args));
      case 'PCT':
        return args.length >= 2 && args[1] !== 0 ? round2((args[0] / args[1]) * 100) : null;
      case 'CAGR':
        if (args.length < 3 || args[0] <= 0 || args[2] <= 0) return null;
        return round2((Math.pow(args[1] / args[0], 1 / args[2]) - 1) * 100);
      default:
        return null;
    }
  }

  // Safe numeric-only arithmetic parser (no eval / Function)
  const expr = body.replace(/[A-Za-z_][A-Za-z0-9_]*/g, (id) =>
    id in rowValues ? String(rowValues[id]) : 'NaN'
  );
  if (!/^[0-9+\-*/().\s]+$/.test(expr)) return null;
  const tokens = expr.match(/(\d+(?:\.\d+)?|\.\d+|[+\-*/()])/g);
  if (!tokens) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseFactor = (): number => {
    const t = peek();
    if (t === '(') {
      consume();
      const val = parseExpr();
      if (peek() !== ')') return NaN;
      consume();
      return val;
    }
    if (t === '-') {
      consume();
      return -parseFactor();
    }
    if (t === '+') {
      consume();
      return parseFactor();
    }
    consume();
    return Number(t);
  };

  const parseTerm = (): number => {
    let val = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const rhs = parseFactor();
      val = op === '*' ? val * rhs : rhs === 0 ? NaN : val / rhs;
    }
    return val;
  };

  const parseExpr = (): number => {
    let val = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };

  const result = parseExpr();
  if (pos !== tokens.length || !Number.isFinite(result)) return null;
  return round2(result);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
