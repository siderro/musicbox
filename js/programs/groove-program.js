// Groovebox jako program pro transport: bicí + akordy + basa podle kolečka a grooveu, k tomu lick.
// Změny tóniny, kolečka, grooveu i smyčky se načtou vždy na začátku taktu, takže se dá
// přepínat za chodu a hudba se nezastaví. Co hraje a co se opakuje: programs/playback.js.

import { store } from '../state/store.js';
import { buildSong, grooveFor } from './song.js';
import { resolveLoop, nextBar, inLoop, getLick } from './playback.js';
import { playLick } from './lick-player.js';
import { splitSteps, splitTokens } from '../data/validate.js';
import { voiceChord, bassRoot } from '../theory/voicing.js';
import { parseInterval } from '../theory/intervals.js';
import { DRUM_VOICES } from '../audio/drums.js';
import { playChord } from '../audio/keys.js';
import { playBass } from '../audio/bass.js';
import { click } from '../audio/clicks.js';
import { getCtx } from '../audio/engine.js';
import { kitReady, performHit } from '../audio/band.js';
import { GROOVES } from '../data/grooves.js';
import { prefetchDrummer, drummerPlan, hitsIn } from '../audio/drummer.js';
import { getLead } from './lead-bus.js';
import { playEvent, warmUpGuitar } from '../audio/guitar.js';
import { analyzeSong } from '../theory/function.js';
import { compChoice, voicedFor, segmentEvents, eventsInBeats, guitarPlays, walkFor } from '../comp/comp-plan.js';

// Kytarový doprovod místo kláves: na záložce Doprovod vždy, v Sólování s volbou „Doprovod: kytara“.
export const guitarComp = (st) => st.tab === 'comp' || (st.tab === 'solo' && !!st.soloGuitar);

const VELOCITY = { X: 1, x: 0.72, g: 0.3 };
const HITS = /[Xxg]/;

// Basový token → půltóny od kořene akordu. '3', '5', '7' se berou z akordu.
function bassSemis(token, chord) {
  const fromChord = (num, fallback) => {
    const iv = chord.intervals.find((i) => i.replace(/[b#]/g, '') === num);
    return parseInterval(iv ?? fallback).semis;
  };
  if (token === 'R') return 0;
  if (token === '3') return fromChord('3', '3');
  if (token === '5') return fromChord('5', '5');
  if (token === '7') return fromChord('7', 'b7');
  return parseInterval(token).semis;
}

// Kolik kroků trvá nota: 1 + počet následujících '-' (nejdál do `limit`).
function holdLength(lane, i, limit) {
  let n = 1;
  while (i + n < lane.length && n < limit && lane[i + n] === '-') n++;
  return n;
}

export function createGrooveProgram() {
  let s = null;
  let bar = 0;
  let stepInBar = 0;
  let grooveBar = 0;
  let countInLeft = 0;
  let chord = null;
  let voicing = null;
  let pendingJump = null;
  let barStart = 0;
  let curBar = 0;
  let stepDur = 0.1;
  // otázka–odpověď: dvojice taktů zazní dvakrát (poprvé hraje aplikace, podruhé ty)
  let crChunk = 0;
  let crStep = 0;
  let wasCall = false;
  const callMode = () => store.get().teach?.idea === 'call';
  // kytara: hmaty kolečka, události aktuálního segmentu a jestli v tomto taktu hraje (režim střídání)
  let guitar = null; // { rhythmId, voiced, analysis, mode }
  let warmed = null;
  let segEvents = [];
  let barCount = 0;
  let guitarBar = true;
  let lickNow = null; // právě znějící lick (kvůli ztlumení za chodu)

  // lick hraje jen v Sólování a jen když je zapnutý
  const lickOn = (st) => (st.tab === 'solo' && st.lickOn ? getLick() : null);
  const loopFor = (st, bars) => resolveLoop(st.loop, bars, lickOn(st)?.bars ?? null, { band: st.band });

  function load() {
    const st = store.get();
    const song = buildSong(st);
    const g = grooveFor(st.groove, song.progression);
    const beats = g.meter[0];
    s = {
      ...song,
      groove: g,
      sp: g.stepsPerBeat,
      beats,
      stepsPerBar: g.stepsPerBeat * beats,
      drums: Object.entries(g.drums).map(([name, str]) => [DRUM_VOICES[name], splitSteps(str)]),
      comp: g.comp ? splitSteps(g.comp) : [],
      bass: g.bass ? splitTokens(g.bass) : [],
      sound: st.chordSound,
      humanize: st.humanize,
      band: st.band,
      lick: lickOn(st),
      loop: loopFor(st, song.bars),
    };
    // bubeník z nahrávky, když je k tomuto grooveu a souprava je připravená; jinak mřížka
    const gid = Object.keys(GROOVES).find((k) => GROOVES[k] === g);
    prefetchDrummer(gid);
    s.drummer = kitReady() ? drummerPlan(gid, st.tempo, s.bars.length, beats) : null;
    guitar = null;
    if (guitarComp(st)) {
      const analysis = analyzeSong(song, beats);
      const choice = compChoice(st, song, analysis);
      const voiced = voicedFor(choice.sazbaId, song, analysis);
      guitar = { rhythmId: choice.rhythmId, voiced, analysis, mode: st.tab === 'comp' ? st.compMode : 'demo' };
      if (warmed !== voiced && getCtx()) {
        warmUpGuitar(voiced.shapes);
        warmed = voiced;
      }
    }
  }

  const program = {
    id: 'groove',

    reset() {
      load();
      bar = s.loop ? s.loop.from : Math.min(store.get().viewBar, s.bars.length - 1);
      stepInBar = 0;
      grooveBar = 0;
      countInLeft = store.get().countIn ? (s.beats < 3 ? 2 : 1) : 0;
      voicing = null;
      pendingJump = null;
      crChunk = bar;
      crStep = 0;
      wasCall = callMode();
      segEvents = [];
      barCount = 0;
      lickNow = null;
    },

    onStop() {
      lickNow = null;
    },

    // ztlumí znějící lick, kapela hraje dál
    stopLick() {
      lickNow?.stop();
      lickNow = null;
    },

    // takt, který právě začal znít (ne ten, co se plánuje dopředu)
    get playingBar() {
      return countInLeft > 0 ? bar : curBar;
    },

    get loop() {
      return s?.loop ?? null;
    },

    // jde po tomto taktu kolečko jinam než na další takt (smyčka)?
    holds() {
      return !!s && nextBar(bar, s.loop, s.bars.length) !== (bar + 1) % s.bars.length;
    },

    jumpTo(i) {
      pendingJump = i;
    },

    // Čas nejbližší příští první doby (pro lick přehrávaný přes groove).
    nextDownbeat() {
      const barDur = s.stepsPerBar * stepDur;
      let t = barStart + barDur;
      while (t < getCtx().currentTime + 0.05) t += barDur;
      return t;
    },

    // Čas, kdy groove příště dojde na takt `target` a dobu `beat` (může být záporná = předtaktí).
    timeOf(target, beat = 0) {
      const beatDur = s.sp * stepDur;
      const barDur = s.beats * beatDur;
      const L = s.bars.length;
      let t = barStart + ((((target - curBar) % L) + L) % L) * barDur + beat * beatDur;
      while (t < getCtx().currentTime + 0.12) t += L * barDur;
      return { t, beatDur };
    },

    get stepsPerBeat() {
      return s?.sp ?? 4;
    },

    step(time, emit, muted) {
      if (stepInBar === 0) {
        load();
        grooveBar %= s.groove.bars; // po přepnutí na kratší groove
        if (pendingJump != null && countInLeft === 0) {
          bar = pendingJump;
          pendingJump = null;
          crChunk = bar;
          crStep = 0;
        }
        bar %= s.bars.length;
        // smyčka se přepnula jinam → hned od jejího začátku (na hranici taktu)
        if (s.loop && !inLoop(bar, s.loop, s.bars.length) && countInLeft === 0) bar = s.loop.from;
        barStart = time;
        curBar = countInLeft > 0 ? (bar - 1 + s.bars.length) % s.bars.length : bar;
        if (callMode() && !wasCall && !s.loop) {
          crChunk = bar;
          crStep = 0;
        }
        wasCall = callMode() && !s.loop;
        if (countInLeft === 0) {
          guitarBar = guitar ? guitarPlays(guitar.mode, barCount) : false;
          if (guitar) emit(time, 'comp', { bar, play: guitarBar, mode: guitar.mode, barCount });
        }
      }
      stepDur = 60 / store.get().tempo / s.sp;
      const dur = stepDur;
      const isBeat = stepInBar % s.sp === 0;

      if (countInLeft > 0) {
        if (isBeat) {
          const beat = stepInBar / s.sp;
          if (!muted) click(time, beat === 0 ? 2 : 1, 'click');
          emit(time, 'countin', { beat, beats: s.beats });
        }
        if (++stepInBar >= s.stepsPerBar) {
          stepInBar = 0;
          countInLeft--;
        }
        return dur;
      }

      const chords = s.bars[bar];
      const segLen = s.stepsPerBar / chords.length;
      const seg = Math.floor(stepInBar / segLen);
      const chordStart = stepInBar % segLen === 0;
      const stepsLeftInChord = segLen - (stepInBar % segLen);
      const role = wasCall ? (crStep < 2 ? 'call' : 'response') : null;
      if (chordStart) {
        chord = chords[seg];
        voicing = voiceChord(chord.tones, voicing);
        segEvents = [];
        if (guitar) {
          const idx = guitar.analysis.byBar[bar]?.[seg] ?? 0;
          const shape = guitar.voiced.shapes[idx];
          // basový přechod jen tam, kde je jisté, který akord přijde (ne při „drž akord“, otázce–odpovědi a skoku)
          const sure = !wasCall && pendingJump == null && (seg < chords.length - 1 || !program.holds());
          const walkTo = sure ? walkFor(guitar.voiced, guitar.analysis, idx) : null;
          segEvents = segmentEvents(guitar.rhythmId, shape, { meterBeats: s.beats, chordsInBar: chords.length, bar, seg }, { walkTo });
        }
        const next = seg + 1 < chords.length ? chords[seg + 1] : s.bars[nextBar(bar, s.loop, s.bars.length)][0];
        emit(time, 'chord', { bar, seg, chord, next, total: s.bars.length, role, crChunk, crStep });
      }
      if (isBeat) emit(time, 'beat', { beat: stepInBar / s.sp, beats: s.beats, bar, role });
      emit(time, 'tick', { bar, seg, beatInBar: stepInBar / s.sp, beats: s.beats, role });

      if (!muted && s.lick && bar === s.lick.bar) {
        // lick začne přesně na své době (i uprostřed kroku)
        const b0 = stepInBar / s.sp;
        if (s.lick.beat >= b0 - 1e-6 && s.lick.beat < b0 + 1 / s.sp - 1e-6) {
          const t = time + (s.lick.beat - b0) * stepDur * s.sp;
          lickNow = playLick(s.lick.def, s.lick.plan, t);
          emit(t, 'lick', { start: t, beatDur: lickNow.beatDur, beats: lickNow.beats, swing: lickNow.swing, id: s.lick.id });
        }
      }

      if (!muted && !s.band && isBeat) {
        // bez kapely aspoň tichý puls, ať je slyšet, kde lick sedí
        click(time, stepInBar === 0 ? 0.6 : 0.35, 'click');
      }

      if (!muted) {
        const i = grooveBar * s.stepsPerBar + stepInBar;
        const jitter = () => (s.humanize ? Math.random() * 0.004 : 0);
        const vel = (v) => (s.humanize ? v * (0.95 + Math.random() * 0.1) : v);

        if (!s.band) {
          // kapela ztlumená
        } else if (s.drummer) {
          // úsek nahrávky jde s kolečkem (break na konci kolečka); krátké kolečko a „drž akord“ podle počtu taktů
          const k = s.bars.length >= 8 && !s.loop ? bar : barCount;
          const b0 = stepInBar / s.sp;
          const beatDur = stepDur * s.sp;
          const now = getCtx().currentTime;
          for (const hit of hitsIn(s.drummer, k, b0, b0 + 1 / s.sp, s.beats)) {
            performHit(hit.voice, Math.max(now + 0.002, time + (hit.beat - b0) * beatDur), hit.vel);
          }
        } else {
          for (const [voice, lane] of s.drums) {
            const ch = lane[i];
            if (HITS.test(ch)) voice(time + jitter(), vel(VELOCITY[ch]));
          }
        }

        const c = s.comp[i];
        if (guitar) {
          // okno kroku v dobách segmentu: každá událost právě jednou i při změně tempa uprostřed
          if (guitarBar && (s.band || store.get().tab === 'comp')) {
            const spb = stepDur * s.sp;
            const b0 = (stepInBar % segLen) / s.sp;
            for (const ev of eventsInBeats(segEvents, b0, b0 + 1 / s.sp)) playEvent(ev, time + (ev.beat - b0) * spb + jitter(), spb);
          }
        } else if (s.band && c && (HITS.test(c) || (c === '-' && chordStart))) {
          const steps = holdLength(s.comp, i, stepsLeftInChord);
          playChord(voicing, time + jitter(), steps * dur * 0.92, vel(VELOCITY[c] ?? 0.72), s.sound);
        }

        const b = s.bass[i];
        if (s.band && b && (/^(R|[b#]?\d+)$/.test(b) || (b === '-' && chordStart))) {
          const token = b === '-' ? 'R' : b;
          const steps = holdLength(s.bass, i, stepsLeftInChord);
          playBass(bassRoot(chord.rootPc) + bassSemis(token, chord), time + jitter(), steps * dur * 0.9, vel(0.8));
        }

        getLead()?.(time, { bar, seg, beatInBar: stepInBar / s.sp, sp: s.sp, beatDur: stepDur * s.sp, role });
      }

      if (++stepInBar >= s.stepsPerBar) {
        stepInBar = 0;
        barCount++;
        grooveBar = (grooveBar + 1) % s.groove.bars;
        s.loop = loopFor(store.get(), s.bars); // přepnutí smyčky platí hned od dalšího taktu
        if (s.loop) {
          bar = nextBar(bar, s.loop, s.bars.length);
        } else if (wasCall) {
          crStep = (crStep + 1) % 4;
          if (crStep === 0) crChunk = (crChunk + 2) % s.bars.length;
          bar = (crChunk + (crStep % 2)) % s.bars.length;
        } else {
          bar = (bar + 1) % s.bars.length;
        }
      }
      return dur;
    },
  };
  return program;
}
