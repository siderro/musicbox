// Kapela: které vzorkované nástroje hrají backing. Dokud se vzorky nestáhnou a nedekódují
// (nebo když je v mixu zvolená syntéza), hrají syntetické hlasy z drums.js a bass.js.

import { store } from '../state/store.js';
import { onAudioReady, getCtx, busInput } from './engine.js';
import { prefetch, load, playHit, playNote, isReady } from './sampler.js';

export const BAND = { kit: 'drums-muldjord', bass: 'bass-swag', keys: 'keys-rhodes', guitar: 'guitar-steel' };

export const useSamples = () => store.get().sound !== 'synth';

// stáhnout hned při startu, dekódovat s prvním AudioContextem (v testech pod Node nic)
if (typeof window !== 'undefined') {
  Object.values(BAND).forEach(prefetch);
  onAudioReady(() => Object.values(BAND).forEach(load));
}

// Síla úderu z grooveu (X = 1, x = 0,72, ghost 0,3) → vrstvy soupravy: plný úder bubeníka
// je na doprovod moc, nejvyšší vrstva zazní jen u přízvuků.
const kitVel = (v) => 0.12 + 0.72 * v;

// Hlasitost vzorků vůči zbytku mixu (změřeno: souprava o ~2,5 dB tišší než syntéza,
// basa DI má malé RMS – zvednutá tak, aby seděla kousek pod bicími).
const KIT_GAIN = 1.3;
const BASS_GAIN = 2;
const KEYS_GAIN = 0.5;
// nahrávky bubeníků mají plné údery (síla až 127) – o 3 dB tišeji, ať je limiter nemačká
const PERFORM_GAIN = 0.9;

export function hit(name, t, v) {
  return useSamples() && playHit(BAND.kit, name, t, { vel: kitVel(v), gain: KIT_GAIN });
}

export const kitReady = () => useSamples() && isReady(BAND.kit);

// Úder z nahrávky bubeníka: síla 1–127 přímo na vrstvy soupravy. Šlapka hi-hatu nemá
// vlastní vzorek – zahraje se tichý zavřený hi-hat.
export function performHit(voice, t, vel) {
  const name = voice === 'pedal' ? 'hat' : voice;
  const v = (voice === 'pedal' ? 0.45 : 1) * vel / 127;
  return playHit(BAND.kit, name, t, { vel: Math.max(0.05, v), gain: PERFORM_GAIN });
}

// Akord na Rhodes: tóny lehce rozbrnknuté zdola nahoru (0–12 ms), každý trochu jinak silný,
// jak hraje pianista. Síla z grooveu (1 / 0,72) → střední vrstvy, nejtvrdší „bark“ jen výjimečně.
export function keysChord(midis, t, dur, v) {
  if (!useSamples() || !isReady(BAND.keys)) return false;
  let at = t;
  for (const m of midis) {
    const vel = Math.min(1, (0.3 + 0.5 * v) * (0.92 + Math.random() * 0.16));
    playNote(BAND.keys, m, at, { vel, dur, bus: 'chords', gain: KEYS_GAIN });
    at += 0.002 + Math.random() * 0.004;
  }
  return true;
}

// Tón doprovodné kytary (vzorek akustiky), nebo null – pak hraje Karplus-Strong.
// Vzorky nemají střídání, tak každý tón dostane drobně jiné ladění a sílu.
const GUITAR_GAIN = 0.31;
export function guitarNote(midi, t, vel, out) {
  if (!useSamples() || !isReady(BAND.guitar)) return null;
  return playNote(BAND.guitar, midi, t, {
    vel: Math.min(1, vel * (0.9 + Math.random() * 0.2)),
    dur: null,
    bus: out,
    gain: GUITAR_GAIN,
    cents: (Math.random() - 0.5) * 6,
  });
}

// Basa nahraná přímo (DI) má ostré špičky; jemný kompresor jako v každém mixu ji srovná.
let bassComp = null;
function bassOut() {
  const ctx = getCtx();
  if (bassComp?.ctx === ctx) return bassComp.node;
  const c = ctx.createDynamicsCompressor();
  c.threshold.value = -20;
  c.knee.value = 8;
  c.ratio.value = 4;
  c.attack.value = 0.003;
  c.release.value = 0.12;
  const makeup = ctx.createGain();
  makeup.gain.value = 1;
  c.connect(makeup).connect(busInput('bass'));
  bassComp = { ctx, node: c };
  return c;
}

export function bassNote(m, t, dur, v) {
  return useSamples() && playNote(BAND.bass, m, t, { vel: v, dur, bus: bassOut(), gain: BASS_GAIN });
}
