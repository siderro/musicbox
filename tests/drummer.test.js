import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { DRUMMER_GROOVES, windowLength, bestStart, hitsIn } from '../js/audio/drummer.js';
import { GROOVES } from '../js/data/grooves.js';
import { BAND } from '../js/audio/band.js';

test('úsek nahrávky: násobek kolečka, aspoň 8 taktů', () => {
  assert.equal(windowLength(12, 64), 12);
  assert.equal(windowLength(4, 64), 8);
  assert.equal(windowLength(2, 64), 8);
  assert.equal(windowLength(16, 64), 16);
  assert.equal(windowLength(16, 10), 10);
});

test('break padne na konec úseku, crash na začátek', () => {
  const bars = Array.from({ length: 20 }, () => [[0, 0, 100]]);
  const fill = Array(20).fill(0);
  const crash = Array(20).fill(false);
  fill[3] = 5; // break uprostřed, ten se nehodí
  fill[15] = 8;
  crash[8] = true;
  assert.equal(bestStart({ bars, fill, crash }, 8), 8);
});

test('předběhnutý úder dalšího taktu zazní v posledním kroku', () => {
  const plan = { perf: { bars: [[[0, 0, 90], [2.5, 1, 60]], [[-0.08, 1, 40], [1, 0, 90]]] }, start: 0, w: 2, voices: ['kick', 'snare'] };
  assert.deepEqual(hitsIn(plan, 0, 0, 0.5, 4).map((h) => h.voice), ['kick']);
  const last = hitsIn(plan, 0, 3.5, 4, 4);
  assert.equal(last.length, 1);
  assert.ok(Math.abs(last[0].beat - 3.92) < 1e-9);
  // v dalším taktu se předběhnutý úder už nezopakuje
  assert.deepEqual(hitsIn(plan, 1, 0, 0.5, 4).map((h) => h.voice), []);
});

test('nahrávky existují, sedí taktem ke grooveu a souprava má všechny hlasy', () => {
  const kit = JSON.parse(readFileSync(`samples/${BAND.kit}/map.json`, 'utf8'));
  for (const g of DRUMMER_GROOVES) {
    assert.ok(GROOVES[g], `neznámý groove ${g}`);
    const path = `samples/drummers/${g}.json`;
    assert.ok(existsSync(path), path);
    const d = JSON.parse(readFileSync(path, 'utf8'));
    assert.ok(d.perfs.some((p) => p.bpb === GROOVES[g].meter[0]), `${g}: žádná nahrávka v taktu ${GROOVES[g].meter[0]}`);
    for (const v of d.voices) assert.ok(v === 'pedal' || kit.voices[v], `${g}: souprava nemá ${v}`);
    for (const p of d.perfs) assert.equal(p.bars.length, p.fill.length);
  }
});
