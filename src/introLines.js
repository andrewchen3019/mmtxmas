// The script of the intro, in order. Each line can have a recording in src/voices, named after its speaker
// and number: Brown Bear's second line is brownbear-2, Gogo's first is gogo-1. Until it has one, the
// browser's own speech reads it out. After changing the lines, run `node tools/voice_placeholders.mjs`.
//   shot  camera move (SHOTS in intro.js)     tv    card on the studio's screen
//   show  thing that pops up by Brown Bear    arms  how far the right and left arm are raised
export const SPEAKERS = {
  brownbear: { name: 'Brown Bear', pitch: 0.95, rate: 1.02 },
  gogo: { name: 'Gogo', pitch: 0.35, rate: 0.92 },
};
export const SCRIPT = [
  { who: 'brownbear', shot: 'wide', arms: [0, 1.9], text: 'Hello, Mini Fergs! Today we have a special mission!' },
  { who: 'brownbear', shot: 'screenside', tv: 'all', arms: [0, 1.1], text: 'Your mission is to ride a sleigh to deliver presents to these four locations.' },
  { who: 'brownbear', shot: 'screen', tv: 'city', text: 'To Mew Mew Tower in Mew Mew City,' },
  { who: 'brownbear', shot: 'screen', tv: 'uni', text: 'to Duke University,' },
  { who: 'brownbear', shot: 'screen', tv: 'volcano', text: 'to Big Lion’s Volcano,' },
  { who: 'brownbear', shot: 'screen', tv: 'mountain', text: 'and to Pika’s Castle.' },
  { who: 'brownbear', shot: 'tree', tv: 'all', show: 'present', text: 'In each location there will be a Christmas tree that you will place a present under.' },
  { who: 'gogo', shot: 'gogo', arms: [0.25, 0.25], text: 'Mwahahahaha! I hate Christmas.' },
  { who: 'gogo', shot: 'gogoclose', arms: [0.1, 0], text: 'You’ll never be able to deliver the presents' },
  { who: 'gogo', shot: 'army', arms: [0.5, 0.5], text: 'when my Bear Soldiers will be waiting in every location, ready to attack!' },
  { who: 'brownbear', shot: 'desk', show: 'coin', tv: 'logo', arms: [0.8, 0], text: 'Remember to collect Jolly Coins while riding in your sleigh and in the locations.' },
  { who: 'brownbear', shot: 'desk', show: 'blaster', arms: [0.8, 0], text: 'You can use Jolly Coins as ammo for your Jolly Blasters.' },
  { who: 'brownbear', shot: 'close', arms: [0.4, 0.4], text: 'The Bear Soldiers can’t stand jollyness!' },
  { who: 'brownbear', shot: 'desk', show: 'potion', arms: [0.8, 0], text: 'Also, remember to collect health potions to heal!' },
  { who: 'brownbear', shot: 'finale', arms: [1.9, 1.9], text: 'Good luck, and let the mission begin!' },
];
const said = {};
for (const l of SCRIPT) l.id = `${l.who}-${(said[l.who] = (said[l.who] || 0) + 1)}`;
