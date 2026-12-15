import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { BAND } from '../js/audio/band.js';
import { DRUM_VOICES } from '../js/audio/drums.js';

const dir = (id) => join('samples', id);
const mapOf = (id) => JSON.parse(readFileSync(join(dir(id), 'map.json'), 'utf8'));

test('každý nástroj kapely má map.json, licenci a všechny soubory', () => {
  for (const id of Object.values(BAND)) {
    const map = mapOf(id);
    assert.ok(existsSync(join(dir(id), 'LICENSE.txt')), `${id}: chybí LICENSE.txt`);
    assert.ok(map.license && map.credit, `${id}: chybí licence nebo autor`);
    const layers = map.type === 'kit' ? Object.values(map.voices).flat() : map.notes.flatMap((n) => n.layers);
    for (const l of layers) {
      assert.ok(l.v > 0 && l.v <= 1, `${id}: síla vrstvy ${l.v}`);
      for (const f of l.files) assert.ok(existsSync(join(dir(id), f)), `${id}: chybí ${f}`);
    }
    const used = new Set(layers.flatMap((l) => l.files));
    const extra = readdirSync(dir(id)).filter((f) => f.endsWith('.m4a') && !used.has(f));
    assert.deepEqual(extra, [], `${id}: soubory navíc`);
  }
});

test('vrstvy jdou od nejtišší po nejsilnější', () => {
  const kit = mapOf(BAND.kit);
  for (const [name, layers] of Object.entries(kit.voices)) {
    assert.ok(layers.every((l, i) => i === 0 || l.v > layers[i - 1].v), name);
    assert.equal(layers[layers.length - 1].v, 1, name);
  }
});

test('souprava má hlasy, které groovy používají (kromě rim a clap)', () => {
  const kit = mapOf(BAND.kit);
  for (const name of Object.keys(DRUM_VOICES).filter((n) => !['rim', 'clap'].includes(n))) {
    assert.ok(kit.voices[name], `chybí ${name}`);
  }
});

test('basa pokryje rozsah grooveboxu (MIDI 33–60) nejvýš o 2 půltóny od kořene', () => {
  const roots = mapOf(BAND.bass).notes.map((n) => n.root);
  for (let m = 33; m <= 60; m++) {
    assert.ok(roots.some((r) => Math.abs(r - m) <= 2), `MIDI ${m}`);
  }
});
