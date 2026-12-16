// Pruh s přehráváním dole, pořád na očích (i když jsi odscrollovaný u licků).
// Tři otázky na jednom místě: ▶/■ · CO hraje (kapela, lick) · CO se opakuje (kolečko, takt, akord, lick).
// Pod tím malá mapa kolečka se smyčkou a věta, co se po ▶ stane.

import { h } from './dom.js';
import { T } from '../i18n/cs.js';
import { store } from '../state/store.js';
import { buildSong } from '../programs/song.js';
import { resolveLoop, inLoop, getLick, onLick } from '../programs/playback.js';
import { onTransport, isRunning } from '../audio/transport.js';
import { LICKS } from '../data/licks.js';

export function createPlayDock(root, { actions }) {
  const st = () => store.get();

  const playBtn = h('button', { type: 'button', class: 'dock-play', onclick: () => actions.toggle() });
  const rewindBtn = h('button', { type: 'button', class: 'dock-btn', title: T.keyRewind, onclick: () => actions.rewind() }, '⏮');

  const toggle = (cls, onclick) => h('button', { type: 'button', class: `dock-toggle ${cls}`, 'aria-pressed': 'false', onclick });
  const bandBtn = toggle('is-band', () => store.set({ band: !st().band }));
  const lickBtn = toggle('is-lick', () => {
    if (!getLick()) return;
    store.set({ lickOn: !st().lickOn });
  });

  const loopBtns = Object.fromEntries(['form', 'bar', 'chord', 'lick'].map((kind) => [kind, h('button', {
    type: 'button', class: 'dock-seg', 'aria-pressed': 'false', title: T.loopTips[kind],
    onclick: () => actions.setLoop(kind),
  }, T.loopKinds[kind])]));

  const nudge = (d) => store.set({ tempo: Math.max(40, Math.min(220, st().tempo + d)) });
  const tempoOut = h('output', { class: 'dock-tempo-num' });
  const tempoRange = h('input', {
    type: 'range', min: 40, max: 220, step: 1, class: 'bar-range', 'aria-label': T.tempo,
    oninput: (e) => store.set({ tempo: Number(e.target.value) }),
  });
  const countIn = h('input', { type: 'checkbox', onchange: (e) => store.set({ countIn: e.target.checked }) });

  const map = h('div', { class: 'dock-map' });
  const say = h('p', { class: 'dock-say', 'aria-live': 'polite' });

  root.append(
    h('div', { class: 'dock-row' },
      h('div', { class: 'dock-group' }, playBtn, rewindBtn),
      h('div', { class: 'dock-group' }, h('span', { class: 'dock-label' }, T.dockPlays), bandBtn, lickBtn),
      h('div', { class: 'dock-group' }, h('span', { class: 'dock-label' }, T.dockLoop),
        h('div', { class: 'dock-segs', role: 'radiogroup', 'aria-label': T.dockLoop }, Object.values(loopBtns))),
      h('div', { class: 'dock-group dock-tempo' },
        h('button', { type: 'button', class: 'dock-btn', 'aria-label': `${T.tempo} −1`, onclick: () => nudge(-1) }, '−'),
        tempoOut, h('span', { class: 'bar-unit' }, 'bpm'),
        h('button', { type: 'button', class: 'dock-btn', 'aria-label': `${T.tempo} +1`, onclick: () => nudge(1) }, '+'),
        tempoRange),
      h('label', { class: 'dock-check' }, countIn, T.countIn.toLowerCase())),
    h('div', { class: 'dock-row dock-row-map' }, map, say));

  let song = buildSong(st());
  let nowBar = -1; // hraný takt (za chodu)

  // smyčka stejně jako v přehrávači (groove-program)
  const lickPlaying = () => (st().tab === 'solo' && st().lickOn ? getLick() : null);
  const loopNow = () => resolveLoop(st().loop, song.bars, lickPlaying()?.bars ?? null, { band: st().band });

  function drawMap() {
    const L = song.bars.length;
    const loop = loopNow();
    map.style.setProperty('--cols', L);
    map.replaceChildren(...song.bars.map((chords, i) => {
      const inside = !!loop && inLoop(i, loop, L);
      const first = inside && i === loop.from;
      const last = inside && i === (loop.from + loop.len - 1) % L;
      return h('button', {
        type: 'button',
        class: `dock-cell${inside ? ' is-loop' : ''}${first ? ' is-first' : ''}${last ? ' is-last' : ''}${i === nowBar ? ' is-now' : ''}`,
        title: T.dockCellTip,
        onclick: () => actions.goToBar(i),
      }, h('small', {}, i + 1), chords.map((c) => c.symbol).join(' '));
    }));
  }

  function chordsOf(loop) {
    const L = song.bars.length;
    const out = [];
    for (let k = 0; k < loop.len; k++) {
      for (const c of song.bars[(loop.from + k) % L]) if (out.at(-1) !== c.symbol) out.push(c.symbol);
    }
    return out.join(' → ');
  }

  function sentence() {
    const s = st();
    const lick = s.tab === 'solo' ? getLick() : null;
    const lickName = lick ? (LICKS[lick.id]?.short ?? LICKS[lick.id]?.name) : '';
    const lickOn = !!(lick && s.lickOn);
    let who;
    if (s.tab === 'comp') who = T.sayComp(s.band, s.compMode);
    else if (s.band && lickOn) who = T.sayBandLick(lickName);
    else if (s.band) who = T.sayBand;
    else if (lickOn) who = T.sayLick(lickName);
    else return T.sayNothing;
    const loop = loopNow();
    const L = song.bars.length;
    let where;
    if (!loop) where = T.sayForm(L);
    else if (loop.len === 1) where = T.sayBar(loop.from + 1, chordsOf(loop));
    else where = T.sayBars(loop.from + 1, ((loop.from + loop.len - 1) % L) + 1, chordsOf(loop));
    // takt/akord roztažený na lick
    const kind = s.loop.kind;
    const grown = lickOn && (kind === 'bar' || kind === 'chord') && loop
      && resolveLoop(s.loop, song.bars, null).len !== loop.len;
    return `${who} · ${where}${grown ? ` ${T.sayGrown}` : ''}`;
  }

  function draw() {
    const s = st();
    const running = isRunning('groove');
    playBtn.textContent = running ? `■ ${T.keyStop}` : `▶ ${T.keyPlay}`;
    playBtn.setAttribute('aria-pressed', running ? 'true' : 'false');
    bandBtn.textContent = `${s.band ? '✓' : '✕'} ${T.dockBand}`;
    bandBtn.setAttribute('aria-pressed', s.band ? 'true' : 'false');
    const lick = getLick();
    lickBtn.hidden = s.tab !== 'solo';
    lickBtn.disabled = !lick;
    lickBtn.title = lick ? '' : T.dockLickNone;
    lickBtn.textContent = lick ? `${s.lickOn ? '✓' : '✕'} ${T.dockLick}: ${LICKS[lick.id]?.short ?? LICKS[lick.id]?.name}` : `${T.dockLick}: ${T.dockLickPick}`;
    lickBtn.setAttribute('aria-pressed', lick && s.lickOn ? 'true' : 'false');
    Object.entries(loopBtns).forEach(([kind, b]) => b.setAttribute('aria-pressed', s.loop.kind === kind ? 'true' : 'false'));
    loopBtns.lick.hidden = s.tab !== 'solo';
    loopBtns.lick.disabled = !lick;
    tempoOut.textContent = s.tempo;
    if (Number(tempoRange.value) !== s.tempo) tempoRange.value = s.tempo;
    countIn.checked = s.countIn;
    drawMap();
    say.textContent = sentence();
  }

  store.subscribe((s, changed) => {
    if (changed.some((k) => ['progression', 'key'].includes(k))) song = buildSong(s);
    draw();
  });
  onLick(() => draw());
  onTransport((e) => {
    if (e.program && e.program !== 'groove') return;
    if (e.type === 'start' || e.type === 'stop') {
      nowBar = -1;
      draw();
    } else if (e.type === 'chord' && e.data.bar !== nowBar) {
      nowBar = e.data.bar;
      if (e.data.total !== song.bars.length) song = buildSong(st());
      [...map.children].forEach((c, i) => c.classList.toggle('is-now', i === nowBar));
    }
  });

  draw();
}
