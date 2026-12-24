// Everything the bears say. Each line tells the player what the bear is doing or what it knows, so keep them
// short and true to the moment they are said in. Each has its own recording in src/voices, named after its
// group and number: the second `contact` line is contact-2.
// After changing this file, run `node tools/voice_placeholders.mjs`.
export const LINES = {
  patrol: ['All clear here. Keep moving.'], // on its rounds, nothing noticed
  noise: ['I heard a shot. Go check it out!'], // heard the Jolly Blaster, has not seen him
  underfire: ['Someone is shooting at us!'], // hit or nearly hit, has not seen him
  contact: ['I see him! Open fire!', 'There he is! Get him!'],
  attack: ['Keep shooting! Do not let him get away!'], // still sees him
  search: ['He must be close. Keep looking.'], // alerted, but nobody sees him
  lost: ['I can not find him. Back to patrol.'], // gives up the search
  hit: ['I am hit!'],
  down: ['I am down!'],
  // over the radio, between squads
  backup: ['We found the frog! Send backup!'],
  coming: ['Copy that. We are on our way.'],
};
