// Nahrávky skutečných bubeníků (Groove MIDI Dataset, Google Magenta, CC-BY 4.0) → data
// grooveů v samples/drummers/<groove>.json. Každý takt nese údery s časem v dobách
// (i mírně před taktem, bubeník předbíhá), hlas soupravy a sílu 1–127; navíc „skóre breaku“
// a jestli takt začíná crashem, aby přehrávač mohl dát break na konec kolečka.
//
//   node tools/samples/drummers.mjs <složka groove/ z groove-v1.0.0-midionly.zip>

import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readMidi } from './midi.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = process.argv[2];
if (!SRC) {
  console.error('použití: node tools/samples/drummers.mjs <složka groove/>');
  process.exit(1);
}

// Roland TD-11 (nahrávání datasetu) → hlasy soupravy (js/audio/sampler.js, samples/drums-*/map.json)
const VOICES = ['kick', 'snare', 'xstick', 'hat', 'pedal', 'ohat', 'ride', 'bell', 'crash', 'tom1', 'tom2', 'tom4'];
const NOTE = {
  36: 'kick', 38: 'snare', 40: 'snare', 37: 'xstick',
  42: 'hat', 22: 'hat', 44: 'pedal', 46: 'ohat', 26: 'ohat',
  51: 'ride', 59: 'ride', 53: 'bell',
  49: 'crash', 55: 'crash', 57: 'crash', 52: 'crash',
  48: 'tom1', 50: 'tom1', 45: 'tom2', 47: 'tom2', 43: 'tom4', 58: 'tom4',
};

// groove aplikace → nahrávky (různá tempa; přehrávač vezme tu nejbližší)
const PICKS = {
  shuffle: ['drummer5/session1/17_blues-shuffle_72_beat_4-4.mid', 'drummer8/session1/20_rock-shuffle_112_beat_4-4.mid', 'drummer1/session1/51_rock-shuffle_125_beat_4-4.mid'],
  slowBlues: ['drummer5/session1/17_blues-shuffle_72_beat_4-4.mid'],
  jazzSwing: ['drummer10/session1/10_jazz-swing_110_beat_4-4.mid', 'drummer10/session1/1_jazz-swing_124_beat_4-4.mid', 'drummer1/session1/77_jazz-mediumfast_180_beat_4-4.mid'],
  rock8: ['drummer6/session2/1_rock_95_beat_4-4.mid', 'drummer8/session1/28_rock_102_beat_4-4.mid'],
  pop: ['drummer7/session2/104_pop_132_beat_4-4.mid', 'drummer7/session2/96_pop_142_beat_4-4.mid'],
  funk16: ['drummer8/session1/1_funk_95_beat_4-4.mid', 'drummer5/session1/15_funk_100_beat_4-4.mid'],
  ballad: ['drummer7/session3/11_pop-soft_83_beat_4-4.mid'],
  countryTrain: ['drummer7/session2/80_country_78_beat_4-4.mid', 'drummer1/session2/10_country_114_beat_4-4.mid'],
  folk44: ['drummer7/session2/80_country_78_beat_4-4.mid', 'drummer1/session2/10_country_114_beat_4-4.mid'],
  waltz: ['drummer1/session2/6_rock_102_beat_3-4.mid', 'drummer1/session2/4_jazz_120_beat_3-4.mid'],
};

const MAX_BARS = 64;
const EARLY = 0.12; // úder až o tolik dob před taktem patří k taktu (předběhnutí)

function convert(file) {
  const m = readMidi(join(SRC, file));
  const bpb = m.meter?.[1] === 4 ? m.meter[0] : 4;
  const bars = [];
  for (const n of m.notes) {
    const voice = NOTE[n.note];
    if (!voice) continue;
    const bar = Math.floor((n.beat + EARLY) / bpb);
    if (bar >= MAX_BARS) break;
    (bars[bar] ??= []).push([+(n.beat - bar * bpb).toFixed(3), VOICES.indexOf(voice), n.vel]);
  }
  for (let i = 0; i < bars.length; i++) bars[i] ??= [];
  // break: tomy a silné rány na snare mimo backbeat; začátek po breaku: crash na 1
  const backbeats = bpb === 4 ? [1, 3] : [];
  const fill = bars.map((ev) => {
    const toms = ev.filter(([, v]) => VOICES[v].startsWith('tom')).length;
    const loud = ev.filter(([p, v, vel]) => VOICES[v] === 'snare' && vel > 80 && !backbeats.some((b) => Math.abs(p - b) < 0.15)).length;
    return toms * 2 + loud;
  });
  const crash = bars.map((ev) => ev.some(([p, v]) => VOICES[v] === 'crash' && p < 0.15));
  return { src: file.split('/').pop(), bpm: Math.round(m.tempo), bpb, bars, fill, crash };
}

const dir = join(ROOT, 'samples', 'drummers');
mkdirSync(dir, { recursive: true });
for (const [groove, files] of Object.entries(PICKS)) {
  const perfs = files.map(convert);
  const out = {
    credit: 'Groove MIDI Dataset (Google Magenta): Gillick, Roberts, Engel, Eck, Bamman 2019',
    license: 'CC-BY 4.0',
    url: 'https://magenta.tensorflow.org/datasets/groove',
    voices: VOICES,
    perfs,
  };
  writeFileSync(join(dir, `${groove}.json`), JSON.stringify(out));
  console.log(groove.padEnd(13), perfs.map((p) => `${p.bpm} bpm ${p.bpb}/4 ${p.bars.length} t.`).join(' | '));
}
