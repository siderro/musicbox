// Minimální čtení MIDI souboru (formát 0/1): tóny (note on) v dobách, tempo, takt.
// Pro převod nahrávek bubeníků z Groove MIDI Dataset na data grooveu.

import { readFileSync } from 'node:fs';

export function readMidi(path) {
  const b = readFileSync(path);
  let o = 0;
  const str = (n) => b.toString('ascii', o, (o += n));
  const u32 = () => { const v = b.readUInt32BE(o); o += 4; return v; };
  const u16 = () => { const v = b.readUInt16BE(o); o += 2; return v; };
  const vlq = () => { let v = 0; let c; do { c = b[o++]; v = (v << 7) | (c & 0x7f); } while (c & 0x80); return v; };

  if (str(4) !== 'MThd') throw new Error(`${path}: není MIDI`);
  u32();
  u16();
  const tracks = u16();
  const ppq = u16();
  const notes = [];
  let tempo = null;
  let meter = null;
  for (let tr = 0; tr < tracks; tr++) {
    if (str(4) !== 'MTrk') throw new Error(`${path}: poškozená stopa`);
    const end = u32() + o;
    let tick = 0;
    let status = 0;
    while (o < end) {
      tick += vlq();
      let st = b[o];
      if (st & 0x80) o++;
      else st = status; // running status
      if (st === 0xff) {
        const type = b[o++];
        const len = vlq();
        if (type === 0x51 && tempo == null) tempo = 60e6 / ((b[o] << 16) | (b[o + 1] << 8) | b[o + 2]);
        if (type === 0x58 && meter == null) meter = [b[o], 2 ** b[o + 1]];
        o += len;
      } else if (st === 0xf0 || st === 0xf7) {
        o += vlq();
      } else {
        status = st;
        const kind = st & 0xf0;
        const d1 = b[o++];
        const d2 = kind === 0xc0 || kind === 0xd0 ? 0 : b[o++];
        if (kind === 0x90 && d2 > 0) notes.push({ beat: tick / ppq, note: d1, vel: d2 });
      }
    }
    o = end;
  }
  notes.sort((a, b) => a.beat - b.beat);
  return { ppq, tempo, meter, notes };
}
