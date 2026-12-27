// The own tunes as data, sixteen steps per bar. One family: all of them play with the motif 12 15 13 12 8 7 of the roof.
//   notes('0 . 3 .')  half tones, null = nothing new. bass and stab count from the root of the chord, lead from the key note
//                     (with follow: from the root of the chord). arp counts through the notes of the chord: 0 1 2, 3 = the first one octave higher.
//   hits('x.o-')      how hard a drum is hit: x 1, o 0.6, - 0.3
// A section lists its chords, one per bar. Shorter lists of patterns start again. `fill` replaces drums in its last bar.
export const notes = (text) => text.trim().split(/\s+/).map((c) => (c === '.' ? null : Number(c)));
export const hits = (text) => [...text].map((c) => ({ x: 1, o: 0.6, '-': 0.3 }[c] || 0));
export const CHORDS = {
  i: [0, 3, 7], bII: [1, 5, 8], III: [3, 7, 10], iv: [5, 8, 12], v: [7, 10, 14], VI: [8, 12, 15], VII: [10, 14, 17],
  I: [0, 4, 7], ii: [2, 5, 9], IV: [5, 9, 12], V: [7, 11, 14], vi: [9, 12, 16],
  i5: [0, 7, 12], bII5: [1, 8, 13], iv5: [5, 12, 17], bV5: [6, 13, 18], v5: [7, 14, 19], VI5: [8, 15, 20], VII5: [10, 17, 22],
};
const bars = (text) => text.trim().split(/\s+/);

// ---- Dach 44: the tune of version 0.1 with a middle part and a break ----
export const BASS = notes('0 0 . 0 0 . 3 . 0 0 . 0 -2 . 1 .');
export const LEAD = [notes('12 . . 15 . . 13 . . . 12 . 8 . . .'), notes('7 . . . 8 . . 10 . . . . 13 . 12 .')];
const dachDrums = { kick: [hits('x...x...x...x...')], snare: [hits('....x.......x...')], hat: [hits('.o.o.o.o.o.o.o.o')] };
const dach = {
  step: 0.125, key: 55, follow: true, level: 0.76, room: [0.9, 0.35], crowd: 1,
  voices: {
    bass: { osc: [['sawtooth', 1, 0, 1], ['square', 1, 9, 0.5]], v: 0.24, len: 1.1, end: 0.35, cut: 1500, sweep: 3 },
    lead: { oct: 2, osc: [['sawtooth', 1, -7, 1], ['sawtooth', 1, 7, 1]], v: 0.165, len: 3, end: 0.4, cut: 3200, echo: 0.35, room: 0.2 },
    arp: { oct: 2, osc: [['square', 1, 0, 1]], v: 0.092, len: 0.8, end: 0.2, cut: 2600, echo: 0.3, pan: 0.35 },
    pad: { oct: 1, osc: [['sawtooth', 1, -9, 1], ['sawtooth', 1, 9, 1]], v: 0.048, a: 0.25, end: 0.8, cut: 900, room: 0.4 },
  },
  mix: { kick: 0.46, snare: 0.43, hat: 0.13, clap: 0.33, open: 0.13, tom: 0.4, crash: 0.2 },
  sections: [
    { chords: bars('i5 i5 i5 i5 VI5 VI5 bII5 bII5'), bass: [BASS], lead: [null, null, ...LEAD], drums: dachDrums, fill: { snare: hits('....x.......x.xx') } },
    {
      chords: bars('iv5 iv5 i5 i5 VI5 VI5 VII5 VII5'), crash: true, pad: true, bass: [BASS, notes('0 0 . 0 0 . 7 . 0 0 12 0 7 . 12 .')],
      follow: false, lead: [
        notes('12 . 12 . 15 . . 13 . . 12 . 10 . 8 .'), notes('5 . . . . . 8 . 12 . . . . . . .'), notes('12 . 12 . 15 . . 13 . . 12 . 10 . 7 .'), notes('7 . . . . . 3 . 7 . . . . . . .'),
        notes('15 . 15 . 20 . . 19 . . 15 . 12 . 8 .'), notes('8 . . . . . 12 . 15 . . . . . . .'), notes('17 . 17 . 22 . . 20 . . 17 . 14 . 10 .'), notes('14 . . 15 . . 17 . 22 . . . . . . .'),
      ],
      drums: { ...dachDrums, open: [hits('..x...x...x...x.')] }, fill: { snare: hits('....x...o.o.xxxx'), tom: hits('........x.x.....') },
    },
    {
      chords: bars('i5 i5 bII5 bII5'), pad: true, bass: [notes('0 . . . . . . . . . . . -2 . 1 .')], arp: [notes('0 . 1 2 . 1 3 . 0 . 1 2 . 4 3 .')],
      drums: { kick: [hits('x.........x.....')], hat: [hits('..o...o...o...o.')], clap: [null, hits('............o...')] }, fill: { snare: hits('--------ooooxxxx'), kick: hits('x...x...x.x.xxxx') },
    },
    {
      chords: bars('i5 i5 i5 i5 VI5 VI5 bII5 bII5'), crash: true, bass: [BASS, notes('0 0 . 0 0 . 3 . 0 0 12 0 -2 . 1 .')], lead: [...LEAD, null, null], arp: [null, null, notes('0 1 2 3 . 2 1 . 0 1 2 3 . 4 3 2')],
      drums: { ...dachDrums, clap: [hits('....x.......x..o')], open: [hits('..x...x...x...x.')] }, fill: { kick: hits('x...x...x.x.....'), snare: hits('....x...x.xxxxxx') },
    },
  ],
  rage: { tom: hits('x..x..x.x..x..xx'), hat: hits('xoxoxoxoxoxoxoxo'), clap: hits('....x.......x...') },
};

// ---- Kühlhaus 9: half time, glass and long cold chords ----
const ICE1 = notes('0 2 4 2 5 4 2 4 6 4 2 4 5 4 2 1'), ICE2 = notes('6 . 4 . 5 . 2 . 4 . 7 . 5 . 4 .');
const kuehlLead = [notes('12 . . . . . 15 . . . . . 14 . . .'), notes('12 . . . . . . . 8 . . . 7 . . .'), notes('8 . . . . . 12 . . . . . 10 . . .'), notes('7 . . . 10 . . . 14 . . . . . . .')];
const kuehlDrums = { soft: [hits('x.....o...x.....'), hits('x.........x..o..')], snare: [hits('........x.......')], hat: [hits('o.-.o.-.o.-.o.--')], glass: [hits('..............-.'), hits('......-.........')] };
const kuehl = {
  step: 0.114, key: 73.42, level: 0.62, room: [1.8, 0.95], crowd: 0.6,
  voices: {
    bass: { osc: [['triangle', 1, 0, 1], ['sawtooth', 1, 4, 0.4]], v: 0.256, len: 6, end: 0.5, cut: 700 },
    lead: { oct: 2, osc: [['sine', 1, 0, 1], ['triangle', 2, 5, 0.35]], v: 0.22, a: 0.02, len: 6, end: 0.35, echo: 0.45, room: 0.5 },
    arp: { oct: 2, osc: [['triangle', 1, 0, 1], ['sine', 3, 0, 0.28]], v: 0.138, len: 1.6, end: 0.05, echo: 0.4, room: 0.35, pan: -0.25 },
    pad: { oct: 1, osc: [['sawtooth', 1, -11, 1], ['triangle', 2, 11, 1]], v: 0.051, a: 0.4, end: 0.9, cut: 1500, room: 0.6 },
  },
  mix: { soft: 0.56, snare: 0.5, hat: 0.12, glass: 0.15, clap: 0.25, open: 0.12, tom: 0.35, crash: 0.16 },
  sections: [
    { chords: bars('i i VI VI iv iv v v'), pad: true, bass: [notes('0 . . . . . 0 . . . 0 . . . . .')], arp: [ICE1], drums: kuehlDrums, fill: { snare: hits('........x.....oo') } },
    { chords: bars('i VI iv v i VI iv v'), pad: true, bass: [notes('0 . . . . . 0 . . . 0 . . . 7 .')], arp: [ICE2], lead: kuehlLead, drums: kuehlDrums, fill: { snare: hits('........x..x.xxx'), glass: hits('x.x.x.x.........') } },
    {
      chords: bars('bII bII i i VI VII'), pad: true, bass: [notes('0 . . . . . . . . . . . . . . .')], arp: [notes('0 . . 2 . . 4 . . 5 . . 7 . . .'), notes('7 . . 5 . . 4 . . 2 . . 1 . . .')],
      drums: { soft: [hits('x...............')], glass: [hits('....x.......o...')] }, fill: { soft: hits('x...x...x.x.xxxx'), snare: hits('........--ooxxxx') },
    },
    {
      chords: bars('i III VII iv i III bII v'), crash: true, pad: true, bass: [notes('0 . . 0 . . 0 . . . 0 . 7 . 12 .')], arp: [ICE1, ICE2],
      lead: [notes('19 . . . 15 . . . 12 . . . 15 . . .'), notes('14 . . . . . . . 10 . . . . . . .'), notes('17 . . . 14 . . . 10 . . . 14 . . .'), notes('12 . . . . . . . 8 . . . . . . .'), notes('19 . . . 15 . . . 12 . . . 19 . . .'), notes('22 . . . . . . . 15 . . . . . . .'), notes('20 . . . 17 . . . 13 . . . 17 . . .'), notes('14 . . . . . . . 10 . . . 7 . . .')],
      drums: { ...kuehlDrums, hat: [hits('o-o-o-o-o-o-o-oo')], open: [hits('......x.......x.')] }, fill: { snare: hits('........x.x.xxxx'), tom: hits('....x.x.........') },
    },
  ],
  rage: { tom: hits('x.x...x.x.x...xx'), hat: hits('xoxoxoxoxoxoxoxo'), clap: hits('....x.......x...') },
};

// ---- Linie 0: wheels on rails, tac-tac tac-tac ----
const RAILS = [hits('x.o.....x.o.....'), hits('x.o.....x.o...-.')], PULSE = notes('0 0 12 0 0 12 0 0 0 0 12 0 0 12 0 12');
const linieDrums = { kick: [hits('x...x...x...x...')], rail: RAILS, open: [hits('..x...x...x...x.')], hat: [hits('o-.oo-.oo-.oo-.o')], clap: [hits('....x.......x...')] };
const linieLead = [notes('12 . 15 . 12 . 17 . 15 . 12 . 10 . 12 .'), notes('12 . 15 . 12 . 19 . . 18 . 17 . 15 . .'), notes('12 . 15 . 12 . 17 . 15 . 12 . 10 . 8 .'), notes('7 . . 8 . . 10 . . . 7 . 10 . . .')];
const linie = {
  step: 0.1155, key: 46.25, level: 0.84, room: [1.4, 0.7], crowd: 0.8,
  voices: {
    bass: { oct: 1, osc: [['sawtooth', 1, 0, 1], ['square', 0.5, 0, 0.7]], v: 0.192, len: 0.85, end: 0.3, cut: 1300, sweep: 2.5 },
    lead: { oct: 2, osc: [['square', 1, 0, 1], ['square', 1.5, 3, 0.4], ['sine', 4.13, 0, 0.25]], v: 0.132, len: 1.6, end: 0.2, cut: 3800, echo: 0.3, room: 0.25, pan: -0.15 },
    arp: { oct: 2, osc: [['sawtooth', 1, 0, 1]], v: 0.115, len: 0.7, end: 0.15, cut: 2400, echo: 0.4, pan: 0.4 },
    pad: { oct: 1, osc: [['sawtooth', 1, -8, 1], ['square', 1, 8, 0.6]], v: 0.051, a: 0.1, end: 0.7, cut: 1000, room: 0.4 },
    stab: { oct: 1, osc: [['sawtooth', 1, -6, 1], ['sawtooth', 2, 6, 0.6]], v: 0.09, len: 1.2, end: 0.2, cut: 2600, sweep: 2, room: 0.3 },
  },
  mix: { kick: 0.46, rail: 0.43, open: 0.14, hat: 0.11, clap: 0.35, tom: 0.4, crash: 0.18, snare: 0.4 },
  sections: [
    { chords: bars('i i i i VI VI VII VII'), bass: [PULSE], lead: [null, null, null, null, ...linieLead.slice(2)], stab: [notes('. . . 0 . . . . . . . 0 . . . .'), null], drums: linieDrums, fill: { rail: hits('x.o.x.o.xoxoxoxo') } },
    { chords: bars('i i VI VII i i VI v'), crash: true, bass: [PULSE, notes('0 0 12 0 0 12 0 0 7 7 12 7 0 12 7 12')], lead: linieLead, drums: linieDrums, fill: { snare: hits('....x...x.x.xxxx') } },
    { chords: bars('i i bII bII'), pad: true, bass: [notes('0 . . . 0 . . . 0 . . . 0 . 0 .')], arp: [notes('0 1 2 3 2 1 0 1 2 3 4 3 2 1 2 1')], drums: { rail: RAILS, hat: [hits('--------oooooooo')] }, fill: { rail: hits('x.o.x.o.xoxoxxxx'), kick: hits('x...x...x.x.xxxx') } },
    {
      chords: bars('iv iv i i VI VI VII VII'), crash: true, pad: true, bass: [PULSE], arp: [notes('0 . 2 . 3 . 2 . 4 . 3 . 5 . 4 .')], stab: [notes('0 . . 0 . . 0 . . . 0 . . . . .')],
      lead: [notes('17 . . . 20 . . . 19 . . . 17 . . .'), notes('15 . . . . . 17 . 15 . . . 12 . . .'), notes('19 . . . 22 . . . 19 . . . 15 . . .'), notes('12 . . . . . . . . . . . . . . .')],
      drums: linieDrums, fill: { snare: hits('....x..xx.xxxxxx'), tom: hits('x.x...x.........') },
    },
  ],
  rage: { tom: hits('x.xx..x.x.xx..xx'), rail: hits('oooooooooooooooo'), snare: hits('....x.......x...') },
};

// ---- Schmelze: slow, bent steel ----
const FORGE = notes('0 . . 0 . . 0 . 1 . . . 0 . . .'), FORGE2 = notes('0 . . 0 . . 0 . 3 . 1 . 0 . -2 .');
const schmelzeDrums = { heavy: [hits('x..x......x.....'), hits('x..x......x..x..')], slab: [hits('....x.......x...')], anvil: [hits('......o.......x.'), hits('..o...........o.')], hat: [hits('x.o.x.o.x.o.x.o.')] };
const schmelzeLead = [notes('12 . . . 15 . . . 13 . . . . . 12 .'), notes('8 . . . . . . . 7 . . . . . . .'), notes('13 . . . 17 . . . 15 . . . 13 . . .'), notes('12 . . . . . . . . . . . . . . .')];
const schmelze = {
  step: 0.17, key: 65.41, level: 0.48, room: [1.6, 0.5], crowd: 0.8,
  voices: {
    bass: { osc: [['sawtooth', 1, -5, 1], ['square', 0.5, 5, 0.8]], v: 0.24, len: 1.9, end: 0.5, cut: 1500, drive: 5 },
    lead: { oct: 1, osc: [['sawtooth', 1, -8, 1], ['sawtooth', 1, 8, 1], ['square', 0.5, 0, 0.5]], v: 0.198, a: 0.03, len: 6, end: 0.6, cut: 2200, room: 0.45, echo: 0.2 },
    pad: { osc: [['sawtooth', 2, -10, 1], ['sawtooth', 2, 10, 1]], v: 0.051, a: 0.3, end: 0.8, cut: 800, room: 0.5 },
    stab: { oct: 1, osc: [['sawtooth', 1, -7, 1], ['sawtooth', 1, 7, 1]], v: 0.234, len: 3, end: 0.4, cut: 2400, drive: 7, room: 0.2 },
    arp: { oct: 2, osc: [['square', 1, 0, 1], ['sine', 2.76, 0, 0.5]], v: 0.103, len: 1.2, end: 0.08, cut: 3000, echo: 0.4, room: 0.4, pan: 0.3 },
  },
  mix: { heavy: 0.46, slab: 0.53, anvil: 0.33, hat: 0.1, tom: 0.45, crash: 0.2, open: 0.12 },
  sections: [
    { chords: bars('i5 i5 bII5 i5'), bass: [FORGE, FORGE2], drums: schmelzeDrums, fill: { tom: hits('........x.x.x.xx') } },
    { chords: bars('i5 i5 bII5 i5 i5 VI5 bII5 i5'), crash: true, bass: [FORGE, FORGE2], stab: [notes('0 . . . . . . . . . . . . . . .'), null], lead: schmelzeLead, drums: schmelzeDrums, fill: { tom: hits('x..x..x.x.x.xxxx'), slab: hits('....x...........') } },
    { chords: bars('bV5 iv5 bII5 i5'), pad: true, bass: [notes('0 . . . . . . . . . . . . . . .')], arp: [notes('0 . 1 . 2 . 1 . 3 . 2 . 1 . 2 .')], drums: { heavy: [hits('x.......x.......')], anvil: [hits('x...o...x...o.o.')] }, fill: { anvil: hits('x...x...x.x.xxxx'), heavy: hits('x...x...x.x.xxxx') } },
    { chords: bars('i5 VI5 bII5 i5 i5 VI5 v5 bII5'), crash: true, bass: [FORGE, FORGE], stab: [notes('0 . . 0 . . 0 . . . . . . . . .')], lead: [schmelzeLead[0], notes('8 . . . 12 . . . 15 . . . 20 . . .'), notes('13 . . . 17 . . . 15 . . . 13 . . .'), schmelzeLead[3], schmelzeLead[0], notes('20 . . . 19 . . . 15 . . . 12 . . .'), notes('19 . . . 17 . . . 14 . . . 19 . . .'), notes('20 . . . . . . . 13 . . . . . 12 .')], drums: { ...schmelzeDrums, open: [hits('..x...x...x...x.')] }, fill: { slab: hits('....x...x.x.xxxx') } },
  ],
  rage: { tom: hits('x.xxx.xxx.xxx.xx'), anvil: hits('....x.......x...'), hat: hits('xxxxxxxxxxxxxxxx') },
};

// ---- Kanal X: the show starts now! The motif in major, with brass ----
const WALK = notes('0 . 0 . 7 . 0 . 12 . 0 . 7 . 5 .');
const kanalLead = [notes('12 . . 16 . . 14 . 12 . . 9 . . 7 .'), notes('10 . . 14 . . 12 . 10 . . 7 . . 5 .'), notes('9 . . 12 . . 14 . 16 . . 14 . . 12 .'), notes('11 . 14 . 19 . . . . . 14 . 16 . 17 .')];
const kanalDrums = { kick: [hits('x.....x.x.....x.'), hits('x.....x.x..x..x.')], snare: [hits('....x..-....x..-')], hat: [hits('x-o-x-o-x-o-x-o-')], clap: [hits('....o.......o...')] };
const BRASS = [notes('0 . . 0 . . 0 . . . 0 . 0 . . .'), notes('0 . . . . . 0 . . . . . . . . .')];
const kanal = {
  step: 0.099, key: 58.27, level: 0.78, room: [0.8, 0.6], crowd: 1.3,
  voices: {
    bass: { oct: 1, osc: [['triangle', 1, 0, 1], ['sawtooth', 1, 5, 0.5]], v: 0.208, len: 1.5, end: 0.3, cut: 1400, sweep: 2 },
    lead: { oct: 2, osc: [['sawtooth', 1, -5, 1], ['square', 1, 5, 0.6]], v: 0.176, a: 0.015, len: 2.6, end: 0.5, cut: 3600, room: 0.2, echo: 0.15 },
    stab: { oct: 2, osc: [['sawtooth', 1, -10, 1], ['sawtooth', 1, 10, 1]], v: 0.09, a: 0.015, len: 1.4, end: 0.4, cut: 2600, sweep: 2.4, room: 0.3, pan: 0.2 },
    arp: { oct: 3, osc: [['triangle', 1, 0, 1], ['sine', 4, 0, 0.3]], v: 0.103, len: 1, end: 0.1, echo: 0.2, pan: -0.4 },
    pad: { oct: 1, osc: [['sawtooth', 1, -8, 1], ['triangle', 2, 8, 1]], v: 0.051, a: 0.08, end: 0.8, cut: 1500, room: 0.3 },
  },
  mix: { kick: 0.43, snare: 0.47, hat: 0.11, clap: 0.25, open: 0.12, tom: 0.42, crash: 0.2, rim: 0.31 },
  sections: [
    { chords: bars('I VII IV V I VII IV V'), crash: true, bass: [WALK], lead: kanalLead, stab: [null, BRASS[1]], drums: kanalDrums, fill: { snare: hits('....x...x.x.xxxx') } },
    {
      chords: bars('vi vi IV IV ii ii V V'), pad: true, bass: [WALK], arp: [notes('0 1 2 3 . 2 3 4 . 3 2 1 0 . 2 .')], stab: [null, BRASS[0]],
      lead: [notes('16 . . . . . 12 . 9 . . . 12 . . .'), null, notes('17 . . . . . 16 . 12 . . . 9 . . .'), null, notes('14 . . . . . 17 . 14 . . . 9 . . .'), null, notes('14 . . 11 . . 14 . 19 . . . . . . .'), null],
      drums: { ...kanalDrums, open: [hits('..x...x...x...x.')] }, fill: { tom: hits('x..x..x.x.x.x.x.') },
    },
    { chords: bars('I I VI VII'), bass: [notes('0 . . 0 . . 0 . . . . . . . . .')], stab: BRASS, drums: { kick: [hits('x..x..x.........')], clap: [hits('....x.......x.xx')], rim: [hits('x.xx.xx.x.xx.xx.')] }, fill: { snare: hits('--------ooooxxxx'), kick: hits('x...x...x...x...') } },
    { chords: bars('I VII IV V I III VI V'), crash: true, pad: true, bass: [WALK, notes('0 . 0 . 7 . 12 . 0 . 12 . 7 . 0 .')], arp: [notes('0 . 2 . 4 . 2 . 5 . 4 . 2 . 4 .')], lead: [...kanalLead, kanalLead[0], notes('15 . . 19 . . 17 . 15 . . 14 . . 10 .'), notes('12 . . 15 . . 17 . 20 . . 15 . . 12 .'), notes('14 . 19 . 23 . . . . . 19 . 23 . 26 .')], stab: [BRASS[0], BRASS[1]], drums: { ...kanalDrums, open: [hits('..x...x...x...x.')] }, fill: { snare: hits('....x..xx.xxxxxx'), tom: hits('x.x.............') } },
  ],
  rage: { tom: hits('x..x..x.x..x..xx'), kick: hits('x...x...x...x...'), open: hits('..x...x...x...x.') },
};

// ---- Menu, tour and gear: the roof from far away ----
const menuDrums = { soft: [hits('x.........x.....')], rim: [hits('....-.......-..-')], hat: [hits('..o...o...o...o.')] };
const MIST = notes('0 . . 2 . . 4 . . 3 . . 2 . . .');
const menu = {
  step: 0.156, key: 55, level: 0.85, room: [1.8, 0.5], crowd: 0,
  voices: {
    bass: { oct: 1, osc: [['triangle', 1, 0, 1], ['sawtooth', 1, 5, 0.3]], v: 0.208, len: 5, end: 0.4, cut: 700 },
    lead: { oct: 2, osc: [['triangle', 1, 0, 1], ['sawtooth', 1, 6, 0.25]], v: 0.198, a: 0.02, len: 6, end: 0.35, cut: 2400, echo: 0.5, room: 0.4 },
    arp: { oct: 2, osc: [['triangle', 1, 0, 1], ['sine', 2, 4, 0.4]], v: 0.138, len: 3, end: 0.08, echo: 0.5, room: 0.4, pan: 0.3 },
    pad: { oct: 1, osc: [['sawtooth', 1, -10, 1], ['sawtooth', 1, 10, 1]], v: 0.068, a: 0.6, end: 0.9, cut: 900, room: 0.6 },
  },
  mix: { soft: 0.38, rim: 0.2, hat: 0.07, glass: 0.07, crash: 0.08, tom: 0.25 },
  sections: [
    { chords: bars('i i VI VI iv iv v v'), pad: true, bass: [notes('0 . . . . . . . . . 0 . . . . .')], arp: [MIST], drums: menuDrums },
    { chords: bars('i i VI VI iv iv bII v'), pad: true, bass: [notes('0 . . . . . 0 . . . 0 . . . . .')], arp: [MIST, null], lead: [notes('12 . . 15 . . 13 . . . 12 . 8 . . .'), notes('7 . . . . . . . . . . . . . . .'), notes('12 . . 15 . . 12 . . . 10 . 8 . . .'), null, notes('12 . . 17 . . 15 . . . 12 . 8 . . .'), notes('8 . . . . . . . . . . . . . . .'), notes('13 . . 17 . . 15 . . . 13 . 8 . . .'), notes('10 . . . . . . . 7 . . . . . . .')], drums: { ...menuDrums, glass: [null, hits('........o.......')] }, fill: { tom: hits('..........-.o.o.') } },
  ],
  rage: {},
};

export const SONGS = { dach, kuehl, linie, schmelze, kanal, menu };
export const BARS = Object.fromEntries(Object.entries(SONGS).map(([id, s]) => [id, s.sections.reduce((n, p) => n + p.chords.length, 0)]));
const PARTS = ['bass', 'lead', 'arp', 'stab'];

// What sounds in one step: call(part, half tones above the key note or name of a drum, steps until the next note or strength)
export function readStep(song, beat, rage, call) {
  const step = beat % 16;
  let bar = Math.floor(beat / 16), n = 0;
  for (const s of song.sections) n += s.chords.length;
  bar %= n; n = 0;
  while (bar >= song.sections[n].chords.length) bar -= song.sections[n++].chords.length;
  const s = song.sections[n], last = bar === s.chords.length - 1, chord = CHORDS[s.chords[bar]], root = chord[0] > 6 ? chord[0] - 12 : chord[0];
  for (const part of PARTS) {
    const list = s[part], row = list && list[bar % list.length];
    if (!row || row[step] === null) continue;
    let len = 1; while (step + len < 16 && row[step + len] === null) len++;
    const v = row[step];
    if (part === 'stab') for (const c of chord) call(part, c + v, len);
    else if (part === 'arp') call(part, chord[v % 3] + 12 * Math.floor(v / 3), len);
    else call(part, v + (part === 'bass' || (s.follow ?? song.follow) ? root : 0), len);
  }
  if (s.pad && step === 0) for (const c of chord) call('pad', c, 16);
  if (s.crash && step === 0 && bar === 0) call('drum', 'crash', 1);
  for (const name of Object.keys(song.mix)) {
    const list = s.drums[name], row = (last && s.fill?.[name]) || (list && list[bar % list.length]);
    const v = Math.max(row ? row[step] : 0, rage && song.rage[name] ? song.rage[name][step] * 0.85 : 0);
    if (v > 0) call('drum', name, v);
  }
}
