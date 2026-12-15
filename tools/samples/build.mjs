// Převod zdrojových knihoven vzorků (FLAC/WAV, SFZ) na malou podmnožinu pro web:
// vybrané vrstvy síly úderu a střídání, zkrácené s dozněním, AAC (.m4a), a map.json pro sampler.
//
//   node tools/samples/build.mjs <složka se zdroji> [nástroj…]
//
// Zdroje se stahují ručně podle tools/samples/README.md (nejsou v repu, jsou velké).
// Výstup jde do samples/<nástroj>/. Vyžaduje ffmpeg.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = process.argv[2];
const ONLY = process.argv.slice(3);
if (!SRC) {
  console.error('použití: node tools/samples/build.mjs <složka se zdroji> [nástroj…]');
  process.exit(1);
}

// rovnoměrný výběr `count` indexů z 1…n
const spread = (n, count) => Array.from({ length: count }, (_, k) => Math.round(1 + (n - 1) * (count === 1 ? 1 : k / (count - 1))));

// soubor s indexem i, případně nejbližší existující (v sadách občas číslo chybí)
function nearest(dir, i, suffix) {
  const have = readdirSync(dir).map((f) => Number(f.split('-')[0])).filter(Number.isFinite);
  const best = have.reduce((a, b) => (Math.abs(b - i) < Math.abs(a - i) ? b : a));
  return join(dir, `${best}-${suffix}.flac`);
}

// ---------- výška tónu (autokorelace z WAV), aby sampler dorovnal ladění vzorku ----------
function wavF0(path) {
  const b = readFileSync(path);
  let o = 12;
  let fmt;
  let data;
  while (o < b.length) {
    const id = b.toString('ascii', o, o + 4);
    const sz = b.readUInt32LE(o + 4);
    if (id === 'fmt ') fmt = { ch: b.readUInt16LE(o + 10), sr: b.readUInt32LE(o + 12), bits: b.readUInt16LE(o + 22) };
    if (id === 'data') { data = b.subarray(o + 8, o + 8 + sz); break; }
    o += 8 + sz + (sz & 1);
  }
  const bps = fmt.bits / 8;
  const frame = bps * fmt.ch;
  const at = (i) => (bps === 2 ? data.readInt16LE(i * frame) / 32768 : data.readIntLE(i * frame, 3) / 8388608);
  const s = Math.floor(0.3 * fmt.sr);
  const len = Math.floor(0.5 * fmt.sr);
  let best = 0;
  let bestLag = 0;
  for (let lag = Math.floor(fmt.sr / 1000); lag < fmt.sr / 20; lag++) {
    let c = 0;
    for (let i = s; i < s + len; i += 2) c += at(i) * at(i + lag);
    if (c > best) { best = c; bestLag = lag; }
  }
  return fmt.sr / bestLag;
}

// ---------- nástroje ----------
// Každý nástroj vrátí { files: [{ src, out, dur, fade, ch, kbps }], map, license }.

const MULDJORD = 'drums/MuldjordKit SFZ+FLAC-20201018';

function drumsMuldjord() {
  const base = join(SRC, MULDJORD);
  const smp = join(base, 'samples');
  // hlas aplikace → [složka, přípona souboru, počet vrstev, střídání (druhá složka nebo posun indexu), délka, dozvuk]
  const VOICES = {
    kick: ['KdrumL', 'KdrumL', 6, { dir: 'KdrumR', suffix: 'KdrumR' }, 1.0, 0.35],
    snare: ['Snare1', 'Snare', 8, { dir: 'Snare2', suffix: 'Snare' }, 1.2, 0.45],
    // „SnareRest“ = palička opřená o ráfek (cross-stick), hrají ho bubeníci v jazzu a baladách
    xstick: ['SnareRest1', 'SnareRest', 4, { dir: 'SnareRest2', suffix: 'SnareRest' }, 0.8, 0.3],
    hat: ['HihatClosed', 'HihatClosed', 6, { shift: -1 }, 0.5, 0.15],
    ohat: ['HihatOpen', 'HihatOpen', 4, { shift: -1 }, 1.4, 0.6],
    ride: ['RideR', 'RideR', 5, { shift: -1 }, 4.0, 1.8],
    bell: ['RideRBell', 'RideRBell', 3, { shift: -1 }, 3.0, 1.2],
    crash: ['CrashL', 'CrashL', 3, { shift: -1 }, 4.5, 2.0],
    tom1: ['Tom1', 'Tom1', 3, null, 2.0, 0.9],
    tom2: ['Tom2', 'Tom2', 3, null, 2.0, 0.9],
    tom3: ['Tom3', 'Tom3', 3, null, 2.2, 1.0],
    tom4: ['Tom4', 'Tom4', 3, null, 2.4, 1.0],
  };
  const files = [];
  const voices = {};
  for (const [voice, [dir, suffix, count, rr, dur, fade]] of Object.entries(VOICES)) {
    const n = Math.max(...readdirSync(join(smp, dir)).map((f) => Number(f.split('-')[0])).filter(Number.isFinite));
    voices[voice] = spread(n, count).map((idx, k) => {
      const srcs = [nearest(join(smp, dir), idx, suffix)];
      if (rr?.dir) srcs.push(nearest(join(smp, rr.dir), idx, rr.suffix));
      if (rr?.shift) srcs.push(nearest(join(smp, dir), Math.max(1, idx + rr.shift), suffix));
      const outs = srcs.map((src, r) => {
        const out = `${voice}-${k + 1}${'ab'[r]}.m4a`;
        files.push({ src, out, dur, fade, ch: 2, kbps: 128 });
        return out;
      });
      return { v: +((k + 1) / count).toFixed(3), files: [...new Set(outs)] };
    });
  }
  return {
    files,
    license: join(base, 'LICENSE.txt'),
    map: {
      type: 'kit',
      name: 'MuldjordKit (FreePats)',
      credit: 'Lars Muldjord, FreePats verze Roberto (zenvoid.org)',
      license: 'CC-BY 4.0',
      url: 'http://freepats.zenvoid.org/Percussion/acoustic-drum-kit.html',
      voices,
    },
  };
}

// Karoryfer Swagbass: názvy souborů mají oktávu o 1 výš (a2 = A1 = MIDI 33), 3 vrstvy, 4 střídání.
function bassSwag() {
  const base = join(SRC, 'swag');
  const NAMES = ['a2', 'c3', 'eb3', 'gb3', 'a3', 'c4', 'eb4', 'gb4', 'a4', 'c5'];
  const LAYERS = [['p', 0.35], ['f', 0.7], ['fff', 1]];
  const files = [];
  const notes = NAMES.map((name, i) => {
    const root = 33 + 3 * i;
    const f0 = wavF0(join(base, 'notes', `${name}_f_rr1.wav`));
    const cents = Math.round(1200 * Math.log2(f0 / (440 * 2 ** ((root - 69) / 12))));
    return {
      root,
      tune: -cents,
      layers: LAYERS.map(([dyn, v]) => ({
        v,
        files: [1, 2].map((r) => {
          const out = `${root}-${dyn}${r}.m4a`;
          files.push({ src: join(base, 'notes', `${name}_${dyn}_rr${r}.wav`), out, dur: 3.5, fade: 1.2, ch: 1, kbps: 112 });
          return out;
        }),
      })),
    };
  });
  return {
    files,
    license: join(base, 'LICENSE'),
    map: {
      type: 'pitched',
      name: 'Swagbass (Karoryfer)',
      credit: 'D. Smolken, Karoryfer Samples',
      license: 'CC0 1.0',
      url: 'https://github.com/sfzinstruments/karoryfer.swagbass',
      release: 0.12,
      notes,
    },
  };
}

// jRhodes3d (Rhodes Mark I Stage 73): plné doznění, 5 vrstev. Vzorky jsou normalizované, vrstvy
// se liší barvou – _1 je nejtvrdší úder; hlasitost vrstvy proto nese pole gain.
function keysRhodes() {
  const base = join(SRC, 'rhodes');
  const NOTES = [[45, 'A_045__A2'], [50, 'A_050__D3'], [55, 'A_055__G3'], [59, 'A_059__B3'], [62, 'A_062__D4'], [65, 'A_065__F4'], [71, 'A_071__B4'], [76, 'A_076__E5']];
  const LAYERS = [[5, 0.25, 0.3], [4, 0.45, 0.45], [3, 0.65, 0.62], [2, 0.85, 0.8], [1, 1, 1]];
  const files = [];
  const notes = NOTES.map(([root, name]) => ({
    root,
    // vysoké tóny nemají všechny vrstvy (B4 a E5 chybí _3)
    layers: LAYERS.filter(([n]) => existsSync(join(base, `${name}_${n}.flac`))).map(([n, v, gain]) => {
      const out = `${root}-${n}.m4a`;
      files.push({ src: join(base, `${name}_${n}.flac`), out, dur: 5, fade: 2, ch: 1, kbps: 96 });
      return { v, gain, files: [out] };
    }),
  }));
  return {
    files,
    license: join(base, 'LICENSE'),
    map: {
      type: 'pitched',
      name: 'jRhodes3d (Rhodes Mark I Stage 73)',
      credit: 'Jeff Learman, jRhodes3d – https://github.com/sfzinstruments/jlearman.jRhodes3d',
      license: 'CC-BY 4.0',
      url: 'https://github.com/sfzinstruments/jlearman.jRhodes3d',
      release: 0.3,
      notes,
    },
  };
}

// FSS Steel String Guitar (FreePats, Seagull): skoro každý půltón E2–C6 nahraný zvlášť,
// silný úder (HV), u některých tónů i střední (MV).
function guitarSteel() {
  const base = join(SRC, 'steel', 'FSS-SteelStringGuitar-SFZ-20200521');
  const smp = join(base, 'samples');
  const have = new Set(readdirSync(smp));
  const roots = [...new Set([...have].map((f) => Number(f.match(/_(\d+)\.wav$/)?.[1])).filter(Number.isFinite))].sort((a, b) => a - b);
  const files = [];
  const notes = roots.map((root) => ({
    root,
    layers: [['MV', 0.6], ['HV', 1]].filter(([dyn]) => have.has(`${dyn}_${root}.wav`)).map(([dyn, v]) => {
      const out = `${root}-${dyn.toLowerCase()}.m4a`;
      files.push({ src: join(smp, `${dyn}_${root}.wav`), out, dur: 4, fade: 1.5, ch: 1, kbps: 96 });
      return { v, files: [out] };
    }),
  }));
  return {
    files,
    license: join(base, 'readme.txt'),
    extra: [join(base, 'gpl.txt')],
    map: {
      type: 'pitched',
      name: 'FSS Steel String Guitar (FreePats)',
      credit: 'Gary Campion (FlameStudios), FreePats úprava roberto@zenvoid.org',
      license: 'GPL-3.0+ se zvláštní výjimkou FreePats',
      url: 'http://freepats.zenvoid.org/Guitar/steel-acoustic-guitar.html',
      release: 0.15,
      notes,
    },
  };
}

// Karoryfer Emilyguitar: elektrická Epiphone, flatwound, nahraná přímo (DI) – sólová kytara
// přes „kombo“ v engine.js. Názvy souborů v běžné notaci (a3 = MIDI 57), 4 vrstvy × 3 střídání.
const NOTE_PC = { c: 0, db: 1, d: 2, eb: 3, e: 4, f: 5, gb: 6, g: 7, ab: 8, a: 9, bb: 10, b: 11 };
const noteMidi = (name) => { const m = /^([a-g]b?)(\d)$/.exec(name); return 12 * (Number(m[2]) + 1) + NOTE_PC[m[1]]; };

function guitarEmily() {
  const base = join(SRC, 'emily');
  const NAMES = ['e2', 'gb2', 'a2', 'c3', 'eb3', 'gb3', 'a3', 'c4', 'eb4', 'gb4', 'a4', 'c5', 'eb5', 'gb5', 'a5', 'c6', 'd6'];
  const LAYERS = [['p', 0.25], ['mp', 0.45], ['mf', 0.75], ['f', 1]];
  const files = [];
  const notes = NAMES.map((name) => {
    const root = noteMidi(name);
    const f0 = wavF0(join(base, 'notes', `${name}_mf_rr1.wav`));
    const cents = Math.round(1200 * Math.log2(f0 / (440 * 2 ** ((root - 69) / 12))));
    return {
      root,
      // měření se u vysokých tónů může splést o oktávu – pak ladění nechat být
      tune: Math.abs(cents) < 50 ? -cents : 0,
      layers: LAYERS.map(([dyn, v]) => ({
        v,
        files: [1, 2].map((r) => {
          const out = `${root}-${dyn}${r}.m4a`;
          files.push({ src: join(base, 'notes', `${name}_${dyn}_rr${r}.wav`), out, dur: 3.5, fade: 1, ch: 1, kbps: 112 });
          return out;
        }),
      })),
    };
  });
  return {
    files,
    license: join(base, 'LICENSE'),
    map: {
      type: 'pitched',
      name: 'Emilyguitar (Karoryfer)',
      credit: 'D. Smolken, Karoryfer Samples',
      license: 'CC0 1.0',
      url: 'https://github.com/sfzinstruments/karoryfer.emilyguitar',
      release: 0.1,
      notes,
    },
  };
}

const INSTRUMENTS = { 'drums-muldjord': drumsMuldjord, 'bass-swag': bassSwag, 'keys-rhodes': keysRhodes, 'guitar-steel': guitarSteel, 'guitar-emily': guitarEmily };

// ---------- převod ----------
function encode({ src, out, dur, fade, ch, kbps }, dir) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-t', String(dur),
    '-af', `afade=t=out:st=${Math.max(0, dur - fade)}:d=${fade}`,
    '-ac', String(ch), '-ar', '44100', '-c:a', 'aac', '-b:a', `${kbps}k`, '-movflags', '+faststart',
    join(dir, out)]);
}

for (const [id, build] of Object.entries(INSTRUMENTS)) {
  if (ONLY.length && !ONLY.includes(id)) continue;
  const { files, map, license, extra = [] } = build();
  const dir = join(ROOT, 'samples', id);
  if (existsSync(dir)) rmSync(dir, { recursive: true });
  mkdirSync(dir, { recursive: true });
  files.forEach((f, i) => {
    encode(f, dir);
    process.stdout.write(`\r${id}: ${i + 1}/${files.length}`);
  });
  copyFileSync(license, join(dir, 'LICENSE.txt'));
  extra.forEach((f) => copyFileSync(f, join(dir, f.split('/').pop())));
  writeFileSync(join(dir, 'map.json'), `${JSON.stringify(map, null, 1)}\n`);
  const kb = files.reduce((s, f) => s + readFileSync(join(dir, f.out)).length, 0) / 1024;
  console.log(`\r${id}: ${files.length} souborů, ${(kb / 1024).toFixed(1)} MB`);
}
