// Start aplikace: rozvržení, záložky a propojení transportu s pohledy.

import { store } from './state/store.js';
import { T } from './i18n/cs.js';
import { h } from './ui/dom.js';
import { validateAll } from './data/validate.js';
import { PROGRESSIONS } from './data/progressions.js';
import { GROOVES } from './data/grooves.js';
import { start, stop, isRunning } from './audio/transport.js';
import { silenceAll } from './audio/engine.js';
import { createGrooveProgram } from './programs/groove-program.js';
import { createMetronomeProgram } from './programs/metronome-program.js';
import { createBar } from './ui/bar.js';
import { createPlayDock } from './ui/play-dock.js';
import { getLick, LOOP_KINDS } from './programs/playback.js';
import { createSoloPanel } from './ui/solo-panel.js';
import { createCompPanel } from './ui/comp-panel.js';
import { createTunerView } from './ui/tuner-view.js';
import { createMetronomeView } from './ui/metronome-view.js';
import { installShortcuts } from './ui/shortcuts.js';

const TABS = [['solo', T.tabSolo], ['comp', T.tabComp], ['tuner', T.tabTuner], ['metro', T.tabMetro]];

// Kontrola obsahu – chyby v nově přidaných předvolbách se ukážou v konzoli.
const problems = validateAll();
if (problems.length) {
  console.warn(`Musicbox: v datech je ${problems.length} problémů:`);
  problems.forEach((p) => console.warn(' •', p));
}

// Uložený stav může odkazovat na předvolbu, která už neexistuje.
{
  const st = store.get();
  const fix = {};
  if (!PROGRESSIONS[st.progression]) fix.progression = Object.keys(PROGRESSIONS)[0];
  if (!GROOVES[st.groove]) fix.groove = Object.keys(GROOVES)[0];
  if (!TABS.some(([id]) => id === st.tab)) fix.tab = 'solo';
  if (Object.keys(fix).length) store.set(fix);
}

const groove = createGrooveProgram();
const metronomeProgram = createMetronomeProgram();

const barEl = h('header', { class: 'bar' });
const tabButtons = TABS.map(([id, label], i) => h('button', {
  class: 'nav-tab', type: 'button', role: 'tab', dataset: { tab: id },
  onclick: () => store.set({ tab: id }),
}, h('kbd', {}, i + 1), label));
const views = Object.fromEntries(TABS.map(([id]) => [id, h('section', { class: `view view-${id}`, role: 'tabpanel' })]));

const dockEl = h('footer', { class: 'dock', 'aria-label': T.dockLabel });
const appEl = document.getElementById('app');
appEl.replaceChildren(barEl, h('main', { class: 'stage' }, Object.values(views)), dockEl);

let solo;
let tuner;

// Je co hrát? V Sólování bez kapely jen se zapnutým lickem.
const somethingToPlay = (st) => st.tab !== 'solo' || st.band || (st.lickOn && !!getLick());

const actions = {
  playGroove() {
    tuner?.stop();
    if (!isRunning('groove') && somethingToPlay(store.get())) start(groove);
  },
  playMetronome() {
    tuner?.stop();
    if (!isRunning('metro')) start(metronomeProgram);
  },
  stopAll() {
    stop();
    silenceAll();
    solo?.stopLick();
  },
  rewind() {
    if (isRunning('groove')) groove.jumpTo(groove.loop?.from ?? 0);
    else store.set({ viewBar: 0 });
  },
  toggle() {
    const metroTab = store.get().tab === 'metro';
    if (isRunning(metroTab ? 'metro' : 'groove')) actions.stopAll();
    else if (metroTab) actions.playMetronome();
    else actions.playGroove();
  },
  // smyčka se kotví k taktu, který právě hraje (nebo je zobrazený)
  setLoop(kind) {
    const st = store.get();
    const at = isRunning('groove') ? groove.playingBar : st.viewBar;
    store.set({ loop: { kind, at } });
  },
  cycleLoop() {
    const kinds = LOOP_KINDS.filter((k) => k !== 'lick' || (store.get().tab === 'solo' && getLick()));
    actions.setLoop(kinds[(kinds.indexOf(store.get().loop.kind) + 1) % kinds.length]);
  },
  // klik na takt v mapě: skok; smyčka na takt/akord se přesune s ním
  goToBar(bar) {
    const st = store.get();
    if (st.loop.kind === 'bar' || st.loop.kind === 'chord') store.set({ loop: { kind: st.loop.kind, at: bar } });
    if (isRunning('groove')) groove.jumpTo(bar);
    else store.set({ viewBar: bar });
  },
};

createBar(barEl, { nav: h('nav', { class: 'tabs', role: 'tablist' }, tabButtons) });
createPlayDock(dockEl, { actions });
solo = createSoloPanel(views.solo, { groove });
solo.setActions({ play: () => actions.playGroove(), goToBar: (b) => actions.goToBar(b) });
const comp = createCompPanel(views.comp, { groove, actions });
tuner = createTunerView(views.tuner, { beforeStart: () => actions.stopAll() });
const metronome = createMetronomeView(views.metro, { actions });
installShortcuts({ actions, solo, comp, metronome });

function showTab() {
  const { tab } = store.get();
  appEl.dataset.tab = tab;
  tabButtons.forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab ? 'true' : 'false'));
  Object.entries(views).forEach(([id, el]) => { el.hidden = id !== tab; });
  if (tab !== 'tuner') tuner.stop();
}
store.subscribe((st, changed) => {
  // vypnul jsi všechno, co hrálo → zastavit
  if (isRunning('groove') && !somethingToPlay(st)) actions.stopAll();
  if (!changed.includes('tab')) return;
  showTab();
  window.scrollTo(0, 0);
});
showTab();
