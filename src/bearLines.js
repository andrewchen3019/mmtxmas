// Everything the bears say. They work for the Grinch, and they hate Christmas. Each line has its own
// recording in src/voices, named after its group and number: the second `contact` line is contact-2,
// and the reply in the third `chat` is chat-3b.
// After changing this file, run `node tools/voice_placeholders.mjs`.
export const LINES = {
  search: ['No presents. No carols. No joy. Just how I like it.', 'If you see any tinsel, stomp on it.', 'I can smell Christmas cheer. Disgusting.', 'Nobody delivers a present on my watch.'],
  contact: ['Present! He has a present! Stop him!', 'Christmas spirit, dead ahead! Grinch him!', 'There is the frog! Steal his Christmas!'],
  flank: ['Go around! Cut him off from that tree!', 'Wrap him up! No bow!', 'Drain his cheer! Every last drop!'],
  hit: ['Ow! That was festive!', 'Yuck! I felt a jingle!', 'Agh! My heart grew a size!'],
  down: ['Oh no... I feel... merry...', 'Tell the Grinch... I like... carols...', 'Is that... holiday cheer? Aah!'],
  lost: ['Where did that jolly little pest go?', 'He got away! Guard the tree!'],
  underfire: ['Incoming cheer! Take cover!', 'He is shooting Christmas at us!'],
  noise: ['Did you hear jingling? I hate jingling!', 'That sounded jolly. Go and stop it!'],
  // in-person conversations: [first bear, reply]
  chat: [
    ['What do you want for Christmas?', 'For it to be cancelled.'],
    ['Why are we wearing these hats?', 'It is a disguise. Stop smiling.'],
    ['I caught myself humming a carol.', 'I will pretend I did not hear that.'],
    ['Did you steal the stockings?', 'And the candy canes. And the last crumb of cookie.'],
  ],
  // over the radio, between squads: [caller, reply]
  radio: [
    ['Christmas check, over.', 'No joy here. Perfect. Over.'],
    ['Any carolers in your sector? Over.', 'One. I took his bells. Over.'],
  ],
  backup: ['All units! Christmas is getting through! Send help!', 'We have a present on the loose! Need backup!'],
  coming: ['On our way! Save some Christmas for us to ruin!', 'Copy that! Bah, humbug, and out!'],
  missing: ['Come in! Please tell me you did not turn jolly!'],
  standdown: ['We lost the frog. Back to hating Christmas, over.'],
};
