// Orientace „kde jsem“: pás tóniny (sedm stupňů s akordy, tóny stupnice, tóny mimo ni)
// a řádek TEĎ → DALŠÍ (stupeň, funkce a spojení akordů: co zůstává, co kam jde).
// Sdílí ho Doprovod i Sólování; panel jen volá update s rozborem kolečka a pozicí.

import { h } from './dom.js';
import { T } from '../i18n/cs.js';
import { keyLabel } from '../theory/notes.js';
import { degreeLabel } from '../theory/chords.js';
import { keyDegrees, outsideTones, connection } from '../theory/connect.js';

const pretty = (iv) => String(iv).replace(/b/g, '♭').replace(/#/g, '♯');

// Další segment s jiným akordem a kolik dob do něj zbývá.
export function nextChange(analysis, cur, beatInSeg = 0) {
  const segs = analysis.segments;
  const sym = segs[cur].chord.symbol;
  let beats = segs[cur].beats - beatInSeg;
  for (let k = 1; k < segs.length; k++) {
    const sg = segs[(cur + k) % segs.length];
    if (sg.chord.symbol !== sym) return { index: sg.index, beats };
    beats += sg.beats;
  }
  return null;
}

export function createKeyStrip() {
  const degRow = h('div', { class: 'ks-row ks-deg' });
  const toneRow = h('div', { class: 'ks-row ks-tones' });
  const keyName = h('b', { class: 'ks-key' });
  const el = h('section', { class: 'ks', 'aria-label': T.ksTitle },
    h('div', { class: 'ks-head' }, h('span', { class: 'ks-label' }, T.ksTitle), keyName),
    h('div', { class: 'ks-body' }, degRow, toneRow));

  let last = '';

  function update({ song, analysis, cur, nextIdx }) {
    const ctx = analysis.ctx;
    const now = analysis.segments[cur];
    const next = nextIdx != null ? analysis.segments[nextIdx] : null;
    const sig = `${song.progression.id ?? ''}|${ctx.tonicPc}|${ctx.mode}|${cur}|${nextIdx}|${analysis.segments.length}`;
    if (sig === last) return;
    last = sig;
    keyName.textContent = keyLabel(ctx.tonicPc, ctx.mode);

    // akordy kolečka podle kořene (každý symbol jednou)
    const used = new Map();
    analysis.segments.forEach((sg) => {
      const list = used.get(sg.chord.rootPc) ?? [];
      if (!list.some((x) => x.chord.symbol === sg.chord.symbol)) list.push(sg);
      used.set(sg.chord.rootPc, list);
    });
    const chordCell = (sg) => h('span', {
      class: `ks-chord${sg.chord.symbol === now.chord.symbol ? ' is-current' : ''}${next && sg.chord.symbol === next.chord.symbol ? ' is-next' : ''}`,
      title: `${sg.chord.symbol} – ${T.fn[sg.fn.fn]}${sg.fn.kind !== 'diatonic' ? ` (${T.fnKind[sg.fn.kind] ?? sg.fn.kind})` : ''}`,
    }, h('small', {}, degreeLabel(sg.chord.degree)), h('b', {}, sg.chord.symbol), h('em', {}, sg.fn.fn));

    const degrees = keyDegrees(ctx);
    const scalePcs = new Set(degrees.map((d) => d.pc));
    const cells = degrees.map((d) => {
      const list = used.get(d.pc);
      return h('span', { class: `ks-cell${list ? ' is-used' : ''}` },
        list ? list.map(chordCell) : h('span', { class: 'ks-chord is-idle' }, h('small', {}, d.roman), h('b', {}, d.symbol)));
    });
    // akordy s kořenem mimo stupnici (♭VII v dur, ♭II …) na konec
    const extra = [...used.entries()].filter(([pc]) => !scalePcs.has(pc)).map(([, list]) => h('span', { class: 'ks-cell is-used is-out' }, list.map(chordCell)));
    degRow.replaceChildren(h('span', { class: 'ks-label' }, T.ksDegrees), ...cells, ...extra);

    // tóny stupnice; tóny hraného akordu zvýrazněné s intervalem k akordu
    const ivOf = new Map(now.chord.tones.map((t) => [t.pc, t.interval]));
    const out = outsideTones(now.chord, now.fn, ctx);
    toneRow.replaceChildren(
      h('span', { class: 'ks-label' }, T.ksTones(now.chord.symbol)),
      ...degrees.map((d) => h('span', { class: `ks-tone${ivOf.has(d.pc) ? ' is-chord' : ''}` },
        h('b', {}, d.name), h('small', {}, ivOf.has(d.pc) ? pretty(ivOf.get(d.pc)) : ''))),
      ...out.map((t) => h('span', { class: 'ks-tone is-chord is-out' }, h('b', {}, t.name), h('small', {}, pretty(t.interval)))),
      ...out.map((t) => h('span', { class: 'ks-why' }, T.ksOut(t, degrees[0].name, degrees.find((d) => d.pc === now.fn.targetPc)?.symbol))));
  }

  return { el, update };
}

const plural = (n, one, few, many) => (n === 1 ? one : n >= 2 && n <= 4 ? few : many);

export function inLabel(beats, beatsPerBar) {
  const b = Math.round(beats);
  if (b <= beatsPerBar) return `za ${b} ${plural(b, 'dobu', 'doby', 'dob')}`;
  const bars = Math.round(beats / beatsPerBar);
  return `za ${bars} ${plural(bars, 'takt', 'takty', 'taktů')}`;
}

// Řádek TEĎ → DALŠÍ se spojením akordů.
export function createNowNext() {
  const nowEl = h('span', { class: 'nn-chord' });
  const nextEl = h('span', { class: 'nn-chord is-next' });
  const links = h('div', { class: 'nn-links' });
  const el = h('section', { class: 'nn', 'aria-live': 'off' },
    h('div', { class: 'nn-top' }, h('span', { class: 'nn-label' }, T.shapeNow), nowEl, h('span', { class: 'nn-arrow' }, '→'), h('span', { class: 'nn-label' }, T.shapeNext), nextEl),
    links);

  const chordInfo = (sg) => [h('b', {}, sg.chord.symbol), ' ', h('span', {}, degreeLabel(sg.chord.degree)), ' · ',
    h('span', {}, T.fnLong[sg.fn.fn]), sg.fn.kind === 'secondary' || sg.fn.kind === 'borrowed' ? h('span', { class: 'nn-kind' }, ` (${T.fnKind[sg.fn.kind]})`) : ''];

  let last = '';
  function update({ analysis, cur, beatInSeg = 0 }) {
    const now = analysis.segments[cur];
    const ch = nextChange(analysis, cur, beatInSeg);
    const when = ch ? inLabel(ch.beats, analysis.beatsPerBar) : '';
    const sig = `${cur}|${ch?.index}|${when}|${analysis.segments.length}|${now.chord.symbol}`;
    if (sig === last) return ch;
    last = sig;
    nowEl.replaceChildren(...chordInfo(now));
    if (!ch) {
      nextEl.replaceChildren(T.nnStays);
      links.replaceChildren();
      return ch;
    }
    const nx = analysis.segments[ch.index];
    nextEl.replaceChildren(...chordInfo(nx), h('span', { class: 'nn-when' }, ` ${when}`));
    const k = connection(now.chord, nx.chord);
    links.replaceChildren(
      ...k.moves.map((m) => h('span', { class: `nn-link${m.role ? ' is-strong' : ''}` },
        h('b', {}, `${m.from} → ${m.to}`), ' ', T.nnMove(m))),
      k.common.length ? h('span', { class: 'nn-link' }, h('b', {}, k.common.map((c) => c.name).join(' ')), ' ', T.nnCommon(k.common)) : '',
      h('span', { class: 'nn-link nn-root' }, T.nnRoot[k.root]));
    return ch;
  }

  return { el, update };
}
