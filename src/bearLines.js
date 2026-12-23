// Everything the bears say. Each line has its own recording in src/voices, named after its group and
// number: the second `contact` line is contact-2, and the reply in the third `chat` is chat-3b.
// After changing this file, run `node tools/voice_placeholders.mjs`.
export const LINES = {
  search: ['Stay together. Check behind everything.', 'Eyes open. That frog could be anywhere.', 'Nothing here. Moving on.', 'Quiet night. Too quiet.', 'I hate the Christmas shift.', 'Keep your paws off the trigger until you see him.', 'Check the bushes. He is small.', 'Look sharp. Somebody is bringing presents.', 'Remember the drill. Nobody walks alone.'],
  contact: ['Contact! Frog spotted! Move up!', 'There he is! Open fire!', 'Frog! Right there!', 'Intruder! He has a present!', 'Got eyes on the frog!', 'He is here! Light him up!'],
  flank: ['Cover me! Moving to flank!', 'Go around! Cut him off!', 'Push left, I will hold here!', 'Keep him pinned!', 'Flank right! Now!', 'Pin him down, I am going around!'],
  hit: ['Oof! I am hit!', 'Ow! My stuffing!', 'He got me!', 'Agh! Just a scratch!', 'I am leaking fluff!', 'Ouch! That was jolly!'],
  down: ['Aah! Bear down!', 'Not the stuffing...', 'Medic! Medic...', 'I feel... so... jolly...', 'Bear down! Bear down!'],
  lost: ['Where did he go?', 'Lost visual. Fan out.', 'He went quiet. Search the area.', 'Lost him. Back to patrol, but stay alert.', 'He cannot have hopped far.'],
  underfire: ['Taking fire!', 'Shots from over there!', 'Where is that coming from?', 'Return fire!', 'We are pinned! Push up!'],
  noise: ['Gunfire! Over there!', 'Shots fired, check it out!', 'Did you hear that? Jolly gun!'],
  // in-person conversations: [first bear, reply]
  chat: [
    ['Did you hear that?', 'Probably just the wind.'],
    ['Is it true he is a frog?', 'A mini one. Watch your feet.'],
    ['My paws are freezing.', 'Walk it off. No overtime for cold paws.'],
    ['Anybody bring honey?', 'Not since the gingerbread incident.'],
    ['What do we have against presents anyway?', 'Orders are orders.'],
    ['Think the frog will make it this far?', 'Not past us he will not.'],
    ['I miss the forest.', 'Focus, rookie.'],
    ['Smell that?', 'Pine needles. Suspicious.'],
    ['Nice hat.', 'You are wearing the same one.'],
    ['Shift change in ten.', 'Then stay alert for ten more.'],
  ],
  // over the radio, between squads: [caller, reply]
  radio: [
    ['Radio check, over.', 'Loud and clear, over.'],
    ['Status report, over.', 'All quiet here, over.'],
    ['What is your position? Over.', 'Still sweeping our sector. Over.'],
    ['Anything on your end? Over.', 'Negative. Just snowmen. Over.'],
    ['Cocoa run after this sweep? Over.', 'Focus. Radio discipline. Out.'],
  ],
  backup: ['All units! Contact! Frog spotted, over!', 'Engaging the frog! Need backup!'],
  coming: ['Copy that! Moving in!', 'On our way! Hold him there!', 'Copy that, we are coming!'],
  missing: ['Come in! Respond!', 'They are not answering. Something is wrong, over.'],
  standdown: ['All units, we lost the intruder. Resume patrol, over.', 'Frog has gone dark. All units, sweep your sectors, over.'],
};
