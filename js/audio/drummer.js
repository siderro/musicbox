// Bubeník z nahrávky: místo mřížky grooveu hraje skutečnou hru bubeníka (Groove MIDI Dataset,
// převod tools/samples/drummers.mjs) na vzorkovanou soupravu. Z nahrávky se vybere úsek délky
// kolečka (aspoň 8 taktů) tak, aby break padl na poslední takt a crash na první.
// Údery mají čas v dobách, takže se přizpůsobí tempu; vybírá se nahrávka s nejbližším tempem.

const BASE = new URL('../../samples/drummers/', import.meta.url);
// groovy, pro které nahrávka existuje (aby se zbytečně nestahovalo, co není)
export const DRUMMER_GROOVES = ['shuffle', 'slowBlues', 'jazzSwing', 'rock8', 'pop', 'funk16', 'ballad', 'countryTrain', 'folk44', 'waltz'];

const data = new Map(); // groove → data | null (stahuje se) | false (chyba)
const plans = new Map();

export function prefetchDrummer(groove) {
  if (!DRUMMER_GROOVES.includes(groove) || data.has(groove) || typeof window === 'undefined') return;
  data.set(groove, null);
  fetch(new URL(`${groove}.json`, BASE))
    .then((r) => r.json())
    .then((d) => data.set(groove, d))
    .catch((e) => {
      data.set(groove, false);
      console.warn(`[drummer] ${groove}: nepodařilo se načíst`, e);
    });
}

// Délka úseku: násobek délky kolečka, aspoň 8 taktů (u 4taktového kolečka break po 8 taktech).
export function windowLength(formBars, available) {
  let w = Math.max(1, formBars);
  while (w < 8) w *= 2;
  return Math.min(w, available);
}

// Nejlepší začátek úseku: break na konci, klid uvnitř, crash na začátku.
export function bestStart(perf, w) {
  let best = 0;
  let bestScore = -Infinity;
  for (let s = 0; s + w <= perf.bars.length; s++) {
    let inner = 0;
    for (let i = s; i < s + w - 1; i++) inner += perf.fill[i];
    const score = perf.fill[s + w - 1] - 0.4 * inner + (perf.crash[s] ? 3 : 0) - (perf.bars[s].length ? 0 : 10);
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best;
}

// Plán pro groove, tempo a délku kolečka: { perf, start, w, voices } nebo null (hraje mřížka).
export function drummerPlan(groove, tempo, formBars, beatsPerBar) {
  const d = data.get(groove);
  if (!d) return null;
  const perfs = d.perfs.filter((p) => p.bpb === beatsPerBar);
  if (!perfs.length) return null;
  const perf = perfs.reduce((a, b) => (Math.abs(Math.log(b.bpm / tempo)) < Math.abs(Math.log(a.bpm / tempo)) ? b : a));
  const key = `${groove}|${perf.src}|${formBars}`;
  if (!plans.has(key)) {
    const w = windowLength(formBars, perf.bars.length);
    plans.set(key, { perf, start: bestStart(perf, w), w, voices: d.voices });
  }
  return plans.get(key);
}

// Údery taktu k (0…w-1) v okně dob [b0, b1). Údery dalšího taktu, které bubeník předběhl
// (záporný čas), patří do posledního kroku tohoto taktu.
export function hitsIn(plan, k, b0, b1, beatsPerBar) {
  const { perf, start, w, voices } = plan;
  const out = [];
  const bar = perf.bars[start + (k % w)];
  for (const [pos, v, vel] of bar) {
    if (pos >= 0 && pos >= b0 && pos < b1) out.push({ beat: pos, voice: voices[v], vel });
  }
  if (b1 >= beatsPerBar - 1e-9) {
    const next = perf.bars[start + ((k + 1) % w)];
    for (const [pos, v, vel] of next) {
      if (pos < 0) out.push({ beat: beatsPerBar + pos, voice: voices[v], vel });
    }
  }
  return out;
}
