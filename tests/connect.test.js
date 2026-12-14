import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tonicNote } from '../js/theory/notes.js';
import { chordInKey } from '../js/theory/chords.js';
import { keyContext, functionOf } from '../js/theory/function.js';
import { keyDegrees, outsideTones, connection } from '../js/theory/connect.js';

const ctxOf = (key, mode) => keyContext({ tonic: tonicNote(key, mode), progression: { mode }, bars: [] });

test('stupně tóniny', () => {
  assert.equal(keyDegrees(ctxOf(0, 'major')).map((d) => `${d.roman} ${d.symbol}`).join('|'), 'I C|ii Dm|iii Em|IV F|V G|vi Am|vii° B°');
  assert.equal(keyDegrees(ctxOf(9, 'minor')).map((d) => `${d.roman} ${d.symbol}`).join('|'), 'i Am|ii° B°|III C|iv Dm|v Em|VI F|VII G');
});

test('tóny mimo stupnici: harmonická moll a vedlejší dominanta', () => {
  const am = ctxOf(9, 'minor');
  const e7 = chordInKey('V7', am.tonic);
  assert.deepEqual(outsideTones(e7, functionOf(e7, am), am).map((t) => [t.name, t.why]), [['G♯', 'harmonic']]);
  const c = ctxOf(0, 'major');
  const a7 = chordInKey('VI7', c.tonic);
  assert.deepEqual(outsideTones(a7, functionOf(a7, c), c).map((t) => [t.name, t.why]), [['C♯', 'secondary']]);
  assert.deepEqual(outsideTones(chordInKey('I', c.tonic), null, c), []);
});

test('E7 → Am: citlivý tón, septima, společné E, kvartový skok', () => {
  const t = tonicNote(9, 'minor');
  const k = connection(chordInKey('V7', t), chordInKey('i', t));
  assert.deepEqual(k.common.map((x) => x.name), ['E']);
  assert.deepEqual(k.moves.slice(0, 2).map((m) => [m.from, m.to, m.role]), [['G♯', 'A', 'leading'], ['D', 'C', 'seventh']]);
  assert.equal(k.root, 'fourthUp');
});

test('G7 → C a Am → Dm', () => {
  const c = tonicNote(0);
  const k = connection(chordInKey('V7', c), chordInKey('I', c));
  assert.deepEqual(k.moves.slice(0, 2).map((m) => [m.from, m.to, m.role]), [['B', 'C', 'leading'], ['F', 'E', 'seventh']]);
  const a = tonicNote(9, 'minor');
  const k2 = connection(chordInKey('i', a), chordInKey('iv', a));
  assert.deepEqual(k2.common.map((x) => x.name), ['A']);
  assert.ok(k2.moves.every((m) => m.role == null));
});

test('A7 → Dm: vedlejší dominanta táhne C♯ na D', () => {
  const c = tonicNote(0);
  const k = connection(chordInKey('VI7', c), chordInKey('ii', c));
  assert.deepEqual(k.moves[0], { from: 'C♯', to: 'D', fromIv: '3', toIv: '1', semis: 1, role: 'leading' });
});
