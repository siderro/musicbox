// Kapela: které vzorkované nástroje hrají backing. Dokud se vzorky nestáhnou a nedekódují
// (nebo když je v mixu zvolená syntéza), hrají syntetické hlasy z drums.js a bass.js.

import { store } from '../state/store.js';
import { onAudioReady } from './engine.js';
import { prefetch, load, playHit, playNote, isReady } from './sampler.js';

export const BAND = { kit: 'drums-muldjord', bass: 'bass-swag', keys: 'keys-rhodes' };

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
const BASS_GAIN = 2.2;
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

export function bassNote(m, t, dur, v) {
  return useSamples() && playNote(BAND.bass, m, t, { vel: v, dur, bus: 'bass', gain: BASS_GAIN });
}
