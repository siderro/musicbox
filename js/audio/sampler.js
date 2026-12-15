// Přehrávač vzorků. Nástroj = složka samples/<id>/ s map.json (z tools/samples/build.mjs):
//   kit:     { voices: { kick: [{ v, files }], … } } – vrstvy podle síly úderu, ve vrstvě střídání
//   pitched: { notes: [{ root, tune, layers: [{ v, gain?, files }] }] } – tón se dopočítá z nejbližšího kořene
//   (gain u vrstvy: když jsou vzorky normalizované a vrstvy se liší jen barvou)
// Každý tón = vlastní AudioBufferSourceNode → obálka → sběrnice. Výška přes playbackRate,
// takže jde plánovat i bend a vibrato (setValueCurveAtTime) na přesný čas AudioContextu.
//
// Soubory se stahují hned (fetch), dekódují se až s AudioContextem (ten vzniká na první klik).

import { getCtx, busInput, registerVoice } from './engine.js';

const BASE = new URL('../../samples/', import.meta.url);
const instruments = new Map(); // id → { map, raw: Map(file → Promise<ArrayBuffer>), buffers, ready, loading }

// Začne stahovat nástroj (bez dekódování). Opakované volání nic nedělá.
export function prefetch(id) {
  if (instruments.has(id)) return instruments.get(id);
  const inst = { id, map: null, buffers: new Map(), ready: false, failed: false, decoding: null };
  inst.fetched = fetch(new URL(`${id}/map.json`, BASE))
    .then((r) => r.json())
    .then((map) => {
      inst.map = map;
      const files = map.type === 'kit'
        ? Object.values(map.voices).flatMap((layers) => layers.flatMap((l) => l.files))
        : map.notes.flatMap((n) => n.layers.flatMap((l) => l.files));
      return Promise.all(files.map((f) => fetch(new URL(`${id}/${f}`, BASE)).then((r) => r.arrayBuffer()).then((b) => [f, b])));
    })
    .catch((e) => {
      inst.failed = true;
      console.warn(`[sampler] ${id}: nepodařilo se načíst`, e);
      return [];
    });
  instruments.set(id, inst);
  return inst;
}

// Dekóduje stažené soubory; volá se, když už existuje AudioContext. Vrací Promise.
export function load(id) {
  const inst = prefetch(id);
  if (inst.decoding) return inst.decoding;
  const ctx = getCtx();
  if (!ctx) return inst.fetched.then(() => inst);
  inst.decoding = inst.fetched.then((raw) => Promise.all(raw.map(([f, b]) => ctx.decodeAudioData(b).then((buf) => inst.buffers.set(f, buf)))))
    .then(() => {
      inst.ready = !inst.failed && inst.buffers.size > 0;
      return inst;
    })
    .catch((e) => {
      inst.failed = true;
      console.warn(`[sampler] ${id}: dekódování selhalo`, e);
      return inst;
    });
  return inst.decoding;
}

export const isReady = (id) => !!instruments.get(id)?.ready;

// ---------- výběr vzorku ----------
const rr = new Map(); // klíč → počítadlo střídání

// nejtišší vrstva, která ještě stačí na požadovanou sílu (jinak nejsilnější)
function pickLayer(layers, vel) {
  return layers.find((l) => l.v >= vel - 1e-6) ?? layers[layers.length - 1];
}

function pickFile(key, layer) {
  const n = (rr.get(key) ?? 0) + 1;
  rr.set(key, n);
  return layer.files[n % layer.files.length];
}

// Ve vrstvě je vzorek nahraný s nějakou silou; drobné rozdíly v síle dorovná hlasitost.
const layerGain = (vel, layer) => (layer.gain ?? 1) * Math.min(1, (vel / layer.v) ** 0.8);

// ---------- přehrání ----------
const chokeGroups = new Map(); // skupina → poslední znějící hlas (otevřený hi-hat)

function voice(buf, t, { gain = 1, rate = 1, dur = null, release = 0.08, bus, pan = 0, offset = 0 }) {
  const ctx = getCtx();
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.setValueAtTime(rate, t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  let out = g;
  if (pan) {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p);
    out = p;
  }
  src.connect(g);
  out.connect(typeof bus === 'string' ? busInput(bus) : bus);
  const natural = (buf.duration - offset) / rate;
  const end = dur == null ? t + natural : Math.min(t + natural, t + dur + release * 4);
  if (dur != null) g.gain.setTargetAtTime(0, t + dur, release / 3);
  src.start(t, offset);
  src.stop(end + 0.01);
  registerVoice(g, [src], end);
  return {
    src,
    gain: g,
    rate,
    // utlumení odjinud (nový úder na stejnou strunu, zavřený hi-hat)
    release(at, time = 0.03) {
      g.gain.cancelScheduledValues(at);
      g.gain.setTargetAtTime(0, at, time / 3);
      try { src.stop(at + time * 2); } catch { /* už skončil */ }
    },
  };
}

// Bicí: hlas soupravy (kick, snare, hat, ohat, ride, bell, crash, tom1–4).
// Vrací false, když nástroj není připravený nebo hlas nemá (volající pak hraje syntézu).
export function playHit(id, name, t, { vel = 1, bus = 'drums', gain = 1 } = {}) {
  const inst = instruments.get(id);
  const layers = inst?.ready && inst.map.voices[name];
  if (!layers) return false;
  const layer = pickLayer(layers, vel);
  const buf = inst.buffers.get(pickFile(`${id}:${name}:${layer.v}`, layer));
  if (!buf) return false;
  // zavřený hi-hat (i šlapka) dusí otevřený
  if (name === 'hat' || name === 'ohat') chokeGroups.get('hat')?.release(t, 0.04);
  const v = voice(buf, t, { gain: gain * layerGain(vel, layer), bus });
  if (name === 'ohat') chokeGroups.set('hat', v);
  return true;
}

// Tónový nástroj: MIDI tón, délka v s. Vrací hlas (pro bend/utlumení) nebo null.
export function playNote(id, midi, t, { vel = 0.8, dur = 1, bus = 'chords', gain = 1, release, pan = 0, cents = 0, offset = 0 } = {}) {
  const inst = instruments.get(id);
  if (!inst?.ready) return null;
  const notes = inst.map.notes;
  // nejbližší kořen; při shodě raději ten nad tónem (posun dolů zní přirozeněji než nahoru)
  const note = notes.reduce((a, b) => (Math.abs(b.root - midi) < Math.abs(a.root - midi) || (Math.abs(b.root - midi) === Math.abs(a.root - midi) && b.root > a.root) ? b : a));
  const layer = pickLayer(note.layers, vel);
  const buf = inst.buffers.get(pickFile(`${id}:${note.root}:${layer.v}`, layer));
  if (!buf) return null;
  const rate = 2 ** ((100 * (midi - note.root) + (note.tune ?? 0) + cents) / 1200);
  return voice(buf, t, { gain: gain * layerGain(vel, layer), rate, dur, release: release ?? inst.map.release ?? 0.1, bus, pan, offset });
}
