// Kapela: které vzorkované nástroje hrají backing. Dokud se vzorky nestáhnou a nedekódují
// (nebo když je v mixu zvolená syntéza), hrají syntetické hlasy z drums.js a bass.js.

import { store } from '../state/store.js';
import { onAudioReady, getCtx, busInput } from './engine.js';
import { prefetch, load, playHit, playNote, isReady } from './sampler.js';

export const BAND = { kit: 'drums-muldjord', bass: 'bass-swag', keys: 'keys-rhodes', guitar: 'guitar-steel', lead: 'guitar-emily' };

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

// ---------- sólová kytara ----------
// Elektrická kytara (vzorky DI) přes kombo v engine.js. Vrací stejné ovládání jako pluck.js
// (rampPitch, holdPitch, vibrato, release), aby lead-voice a lick-player nic neměnily.
// Bend: S-křivka se zákmitem (výš o ~8 centů a usadí se), vibrato jen nahoru od tónu
// se zpožděným náběhem – tak to dělá ruka na struně.
const LEAD_GAIN = 0.8;

function sCurve(from, to, n = 48, overshoot = 0) {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    const s = x * x * (3 - 2 * x); // smoothstep
    // zákmit: plynulý hrb od 60 % do konce, vrchol v 80 %, na konci zpět na cíl
    const over = overshoot * Math.sin(Math.PI * Math.min(1, Math.max(0, (x - 0.6) / 0.4)));
    c[i] = from + (to - from) * s + over;
  }
  c[n - 1] = to;
  return c;
}

export function leadNote(midi, t, vel, legato = false) {
  if (!useSamples() || !isReady(BAND.lead)) return null;
  // hammer-on / pull-off: bez úderu trsátka (začátek vzorku se přeskočí)
  const v = playNote(BAND.lead, midi, t, { vel, dur: null, bus: 'lead', gain: LEAD_GAIN, offset: legato ? 0.015 : 0 });
  if (!v) return null;
  const ctx = getCtx();
  const rate = v.rate;
  const ratio = (st) => rate * 2 ** (st / 12);
  const pr = v.src.playbackRate;
  return {
    midi,
    rampPitch(fromSt, toSt, at, glide) {
      const up = toSt > fromSt;
      const over = up && glide > 0.05 ? ratio(toSt) * (2 ** (8 / 1200) - 1) : 0;
      try {
        pr.setValueCurveAtTime(sCurve(ratio(fromSt), ratio(toSt), 48, over), at, Math.max(0.01, glide));
      } catch {
        // křivka se kříží s jinou automatizací – aspoň lineárně
        pr.setValueAtTime(ratio(fromSt), at);
        pr.linearRampToValueAtTime(ratio(toSt), at + glide);
      }
    },
    holdPitch(st, at) {
      pr.setValueAtTime(ratio(st), at);
    },
    // vibrato jen nahoru: tón kmitá mezi sebou a +hloubkou, 5–6,5 Hz, náběh ~0,2 s
    vibrato(from, to, depthSt = 0.3) {
      if (to <= from + 0.05) return;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5.2 + Math.random() * 1.2;
      const amp = rate * (2 ** (depthSt / 12) - 1) / 2;
      const depth = ctx.createGain();
      depth.gain.setValueAtTime(0, from);
      depth.gain.linearRampToValueAtTime(amp, from + 0.2);
      const offset = ctx.createConstantSource();
      offset.offset.setValueAtTime(0, from);
      offset.offset.linearRampToValueAtTime(amp, from + 0.2);
      lfo.connect(depth).connect(pr);
      offset.connect(pr);
      lfo.start(from);
      offset.start(from);
      lfo.stop(to);
      offset.stop(to);
    },
    release(at, tau = 0.04) {
      v.release(at, tau * 3);
    },
  };
}

export function bassNote(m, t, dur, v) {
  return useSamples() && playNote(BAND.bass, m, t, { vel: v, dur, bus: bassOut(), gain: BASS_GAIN });
}
