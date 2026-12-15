// Kapela: které vzorkované nástroje hrají backing. Dokud se vzorky nestáhnou a nedekódují
// (nebo když je v mixu zvolená syntéza), hrají syntetické hlasy z drums.js a bass.js.

import { store } from '../state/store.js';
import { onAudioReady } from './engine.js';
import { prefetch, load, playHit, playNote } from './sampler.js';

export const BAND = { kit: 'drums-muldjord', bass: 'bass-swag' };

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

export function hit(name, t, v) {
  return useSamples() && playHit(BAND.kit, name, t, { vel: kitVel(v), gain: KIT_GAIN });
}

export function bassNote(m, t, dur, v) {
  return useSamples() && playNote(BAND.bass, m, t, { vel: v, dur, bus: 'bass', gain: BASS_GAIN });
}
