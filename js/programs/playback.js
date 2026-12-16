// Co hraje a co se opakuje: kapela, lick a smyčka. Jediné místo, odkud to čte přehrávač
// (groove-program) i pruh s přehráváním dole (ui/play-dock).
//
// Smyčka = úsek taktů { from, len } v kolečku, může přetéct přes konec (takt 8 → 1).
// Volby: celé kolečko (žádná smyčka), takt, akord (všechny takty, kde akord stojí), lick (takty licku).
// Když hraje lick a smyčka je takt/akord, smyčka se roztáhne tak, aby se do ní lick vešel.

export const LOOP_KINDS = ['form', 'bar', 'chord', 'lick'];

// ---------- úseky taktů ----------
const mod = (a, n) => ((a % n) + n) % n;

// Další takt: uvnitř smyčky dál, na jejím konci (i mimo ni, po přepnutí) zpátky na začátek.
export function nextBar(bar, loop, L) {
  if (!loop || loop.len >= L) return (bar + 1) % L;
  const off = mod(bar - loop.from, L);
  return off < loop.len - 1 ? (bar + 1) % L : loop.from;
}

export const inLoop = (bar, loop, L) => !loop || mod(bar - loop.from, L) < loop.len;

// Nejkratší úsek, který pokryje oba (začíná na začátku jednoho z nich).
export function cover(a, b, L) {
  if (!a) return b;
  if (!b) return a;
  const need = (s) => Math.max(...[a, b].map((r) => mod(r.from - s, L) + r.len));
  const best = [a.from, b.from].map((s) => ({ from: s, len: need(s) })).reduce((x, y) => (y.len < x.len ? y : x));
  return { from: best.from, len: Math.min(best.len, L) };
}

// Akord taktu `bar` a všechny sousední takty se stejným jediným akordem (Am Am → 2 takty).
// Takt se dvěma akordy je úsek sám o sobě – smyčka jde po celých taktech.
export function chordRun(bars, bar) {
  const L = bars.length;
  const one = (i) => (bars[i].length === 1 ? bars[i][0].symbol : null);
  const sym = one(bar);
  if (!sym) return { from: bar, len: 1 };
  let from = bar;
  let len = 1;
  while (len < L && one(mod(from - 1, L)) === sym) {
    from = mod(from - 1, L);
    len++;
  }
  while (len < L && one(mod(from + len, L)) === sym) len++;
  return { from, len };
}

// Takty licku: začíná na době P kolečka (může být záporná = předtaktí), trvá `beats` dob.
export function lickBars(P, beats, bpb, L) {
  const first = Math.floor(P / bpb);
  const last = Math.ceil((P + beats) / bpb - 1e-6) - 1;
  return { from: mod(first, L), len: Math.min(L, Math.max(1, last - first + 1)) };
}

// Kde lick začíná: takt a doba v taktu.
export function lickStart(P, bpb, L) {
  const first = Math.floor(P / bpb);
  return { bar: mod(first, L), beat: P - first * bpb };
}

// Smyčka pro nastavení: { kind, at } + takty kolečka + takty licku (když lick hraje).
// band = false a jen lick: točí se lick, i když je zvolené celé kolečko (prázdné takty nemají smysl).
export function resolveLoop({ kind, at }, bars, lick, { band = true } = {}) {
  const L = bars.length;
  const a = mod(at ?? 0, L);
  let loop = null;
  if (kind === 'bar') loop = { from: a, len: 1 };
  else if (kind === 'chord') loop = chordRun(bars, a);
  else if (kind === 'lick' && lick) loop = lick;
  if (lick && loop) loop = cover(loop, lick, L);
  if (!loop && lick && !band) loop = lick;
  return loop && loop.len >= L ? null : loop;
}

// ---------- lick, který je zrovna vybraný (nastavuje Sólování) ----------
// { def, plan, P, bar, beat, bars: { from, len } } – plan = noty licku (resolveLick / realizeLine)
let lick = null;
const listeners = new Set();

export const getLick = () => lick;
export function setLick(l) {
  lick = l;
  listeners.forEach((fn) => fn(l));
}
export const onLick = (fn) => (listeners.add(fn), () => listeners.delete(fn));
