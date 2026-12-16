import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextBar, inLoop, cover, chordRun, lickBars, lickStart, resolveLoop } from '../js/programs/playback.js';

const c = (symbol) => ({ symbol });
// trampská moll: Am Am Dm Am E7 E7 Am Am
const tramp = ['Am', 'Am', 'Dm', 'Am', 'E7', 'E7', 'Am', 'Am'].map((s) => [c(s)]);

test('další takt: bez smyčky dál, ve smyčce zpátky na začátek', () => {
  assert.equal(nextBar(7, null, 8), 0);
  assert.equal(nextBar(4, { from: 4, len: 2 }, 8), 5);
  assert.equal(nextBar(5, { from: 4, len: 2 }, 8), 4);
  assert.equal(nextBar(4, { from: 4, len: 1 }, 8), 4);
  // mimo smyčku (právě přepnuto) → na začátek smyčky
  assert.equal(nextBar(1, { from: 4, len: 2 }, 8), 4);
  // přes konec kolečka
  assert.equal(nextBar(7, { from: 7, len: 2 }, 8), 0);
  assert.equal(nextBar(0, { from: 7, len: 2 }, 8), 7);
  assert.ok(inLoop(0, { from: 7, len: 2 }, 8));
  assert.ok(!inLoop(1, { from: 7, len: 2 }, 8));
});

test('akord: všechny sousední takty se stejným akordem, i přes konec kolečka', () => {
  assert.deepEqual(chordRun(tramp, 4), { from: 4, len: 2 });
  assert.deepEqual(chordRun(tramp, 2), { from: 2, len: 1 });
  assert.deepEqual(chordRun(tramp, 0), { from: 6, len: 4 });
  // takt se dvěma akordy je úsek sám o sobě
  const two = [[c('C')], [c('F'), c('G7')], [c('C')]];
  assert.deepEqual(chordRun(two, 1), { from: 1, len: 1 });
});

test('takty licku: předtaktí patří do smyčky', () => {
  // lick od 4. doby taktu 4 (index 3) do konce taktu 5: P = 15, 5 dob
  assert.deepEqual(lickBars(15, 5, 4, 8), { from: 3, len: 2 });
  assert.deepEqual(lickStart(15, 4, 8), { bar: 3, beat: 3 });
  // předtaktí před začátkem kolečka
  assert.deepEqual(lickBars(-1, 5, 4, 8), { from: 7, len: 2 });
  assert.deepEqual(lickStart(-1, 4, 8), { bar: 7, beat: 3 });
  // přesně dva takty
  assert.deepEqual(lickBars(16, 8, 4, 8), { from: 4, len: 2 });
});

test('pokrytí dvou úseků', () => {
  assert.deepEqual(cover({ from: 4, len: 1 }, { from: 3, len: 2 }, 8), { from: 3, len: 2 });
  assert.deepEqual(cover({ from: 0, len: 1 }, { from: 7, len: 2 }, 8), { from: 7, len: 2 });
  assert.deepEqual(cover({ from: 2, len: 1 }, { from: 5, len: 1 }, 8), { from: 2, len: 4 });
});

test('smyčka podle volby', () => {
  assert.equal(resolveLoop({ kind: 'form', at: 3 }, tramp, null), null);
  assert.deepEqual(resolveLoop({ kind: 'bar', at: 5 }, tramp, null), { from: 5, len: 1 });
  assert.deepEqual(resolveLoop({ kind: 'chord', at: 5 }, tramp, null), { from: 4, len: 2 });
  const lick = { from: 3, len: 2 };
  assert.deepEqual(resolveLoop({ kind: 'lick', at: 0 }, tramp, lick), lick);
  // takt + lick → smyčka se roztáhne na lick
  assert.deepEqual(resolveLoop({ kind: 'bar', at: 4 }, tramp, lick), { from: 3, len: 2 });
  // celé kolečko s lickem = kolečko; jen lick bez kapely = takty licku
  assert.equal(resolveLoop({ kind: 'form', at: 0 }, tramp, lick), null);
  assert.deepEqual(resolveLoop({ kind: 'form', at: 0 }, tramp, lick, { band: false }), lick);
  // lick bez vybraného licku = celé kolečko
  assert.equal(resolveLoop({ kind: 'lick', at: 0 }, tramp, null), null);
});
