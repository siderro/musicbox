// Co s čím souvisí: stupně tóniny (akordy na stupnici), tóny akordu mimo stupnici
// a spojení dvou akordů – společné tóny, krokové pohyby hlasů (citlivý tón → kořen,
// septima → tercie) a pohyb kořene (kvartový skok = kadence).

import { keyScale, nameTones, chordFamily, rootMotion } from './harmony.js';
import { mod } from './notes.js';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

// Sedm stupňů tóniny s kvintakordem z tónů stupnice (v moll přirozená moll).
export function keyDegrees(ctx) {
  const scale = keyScale(ctx.tonic, ctx.mode);
  return scale.map((t, i) => {
    const tones = [0, 2, 4].map((k) => scale[(i + k) % 7]);
    const symbol = nameTones(tones);
    const minor = /^[A-G][♯♭]?m/.test(symbol);
    const dim = symbol.endsWith('°');
    const r = ROMAN[i];
    return { num: i + 1, roman: minor || dim ? r.toLowerCase() + (dim ? '°' : '') : r, symbol, pc: t.pc, name: t.name };
  });
}

// Tóny akordu, které nejsou ve stupnici tóniny, a proč tam jsou.
export function outsideTones(chord, fn, ctx) {
  return chord.tones.filter((t) => !ctx.keyPcs.has(t.pc)).map((t) => {
    let why = 'chromatic';
    if (ctx.mode === 'minor' && t.pc === mod(ctx.tonicPc + 11, 12)) why = 'harmonic';
    else if (fn?.kind === 'secondary') why = 'secondary';
    else if (fn?.kind === 'borrowed') why = 'borrowed';
    else if (ctx.blues) why = 'blues';
    return { name: t.name, pc: t.pc, interval: t.interval, why };
  });
}

const ROOT_KIND = { 0: 'same', 1: 'halfUp', 2: 'stepUp', 3: 'thirdUp', 4: 'thirdUp', 5: 'fourthUp', 6: 'tritone', 7: 'fifthUp', 8: 'thirdDown', 9: 'thirdDown', 10: 'stepDown', 11: 'halfDown' };

// Spojení akordu a → b. Společné tóny zůstávají, ostatní tóny a jdou na nejbližší tón b
// (nejvýš o celý tón). Citlivý tón = tercie durového/dominantního akordu o půltón pod kořenem b.
export function connection(a, b) {
  const bPcs = new Set(b.tones.map((t) => t.pc));
  const common = a.tones.filter((t) => bPcs.has(t.pc)).map((t) => ({ name: t.name, from: t.interval, to: b.tones.find((u) => u.pc === t.pc).interval }));
  const famA = chordFamily(a);
  const moves = [];
  a.tones.filter((t) => !bPcs.has(t.pc)).forEach((t) => {
    let best = null;
    for (const u of b.tones) {
      const d = mod(u.pc - t.pc + 6, 12) - 6;
      if (Math.abs(d) <= 2 && (!best || Math.abs(d) < Math.abs(best.d))) best = { u, d };
    }
    if (!best) return;
    let role = null;
    if (t.interval === '3' && (famA === 'dom' || famA === 'maj') && best.d === 1 && best.u.interval === '1') role = 'leading';
    else if (t.interval === 'b7' && best.d < 0 && ['3', 'b3'].includes(best.u.interval)) role = 'seventh';
    moves.push({ from: t.name, to: best.u.name, fromIv: t.interval, toIv: best.u.interval, semis: best.d, role });
  });
  // nejdřív to, co táhne (citlivý tón, septima), pak ostatní
  moves.sort((x, y) => (y.role ? 1 : 0) - (x.role ? 1 : 0));
  return { common, moves, root: ROOT_KIND[rootMotion(a, b)] };
}
