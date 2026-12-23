# Bear voices

Every line the bears say has a recording here. The `.wav` files that came with the game are silent placeholders:
until a line is recorded, the game only shows its caption.

To add a recording, save it here under the name in the table, as `.mp3`, `.wav`, `.ogg` or `.m4a`
(for example `contact-1.mp3`). A `.wav` replaces the placeholder. Any other format is used instead of the
placeholder, which can stay or go. Then restart `npm run dev` or build again.

Record the plain voice, with little silence at either end. The game makes it quieter with distance, muffles it
through walls, moves it left or right, varies the pitch a little from bear to bear and adds the walkie-talkie sound.

The lines are in `src/bearLines.js`. After changing them, run `node tools/voice_placeholders.mjs` to update this
folder.

| File name | Line |
| --- | --- |
| `search-1` | Stay together. Check behind everything. |
| `search-2` | Eyes open. That frog could be anywhere. |
| `search-3` | Nothing here. Moving on. |
| `search-4` | Quiet night. Too quiet. |
| `search-5` | I hate the Christmas shift. |
| `search-6` | Keep your paws off the trigger until you see him. |
| `search-7` | Check the bushes. He is small. |
| `search-8` | Look sharp. Somebody is bringing presents. |
| `search-9` | Remember the drill. Nobody walks alone. |
| `contact-1` | Contact! Frog spotted! Move up! |
| `contact-2` | There he is! Open fire! |
| `contact-3` | Frog! Right there! |
| `contact-4` | Intruder! He has a present! |
| `contact-5` | Got eyes on the frog! |
| `contact-6` | He is here! Light him up! |
| `flank-1` | Cover me! Moving to flank! |
| `flank-2` | Go around! Cut him off! |
| `flank-3` | Push left, I will hold here! |
| `flank-4` | Keep him pinned! |
| `flank-5` | Flank right! Now! |
| `flank-6` | Pin him down, I am going around! |
| `hit-1` | Oof! I am hit! |
| `hit-2` | Ow! My stuffing! |
| `hit-3` | He got me! |
| `hit-4` | Agh! Just a scratch! |
| `hit-5` | I am leaking fluff! |
| `hit-6` | Ouch! That was jolly! |
| `down-1` | Aah! Bear down! |
| `down-2` | Not the stuffing... |
| `down-3` | Medic! Medic... |
| `down-4` | I feel... so... jolly... |
| `down-5` | Bear down! Bear down! |
| `lost-1` | Where did he go? |
| `lost-2` | Lost visual. Fan out. |
| `lost-3` | He went quiet. Search the area. |
| `lost-4` | Lost him. Back to patrol, but stay alert. |
| `lost-5` | He cannot have hopped far. |
| `underfire-1` | Taking fire! |
| `underfire-2` | Shots from over there! |
| `underfire-3` | Where is that coming from? |
| `underfire-4` | Return fire! |
| `underfire-5` | We are pinned! Push up! |
| `noise-1` | Gunfire! Over there! |
| `noise-2` | Shots fired, check it out! |
| `noise-3` | Did you hear that? Jolly gun! |
| `chat-1a` | Did you hear that? |
| `chat-1b` | Probably just the wind. |
| `chat-2a` | Is it true he is a frog? |
| `chat-2b` | A mini one. Watch your feet. |
| `chat-3a` | My paws are freezing. |
| `chat-3b` | Walk it off. No overtime for cold paws. |
| `chat-4a` | Anybody bring honey? |
| `chat-4b` | Not since the gingerbread incident. |
| `chat-5a` | What do we have against presents anyway? |
| `chat-5b` | Orders are orders. |
| `chat-6a` | Think the frog will make it this far? |
| `chat-6b` | Not past us he will not. |
| `chat-7a` | I miss the forest. |
| `chat-7b` | Focus, rookie. |
| `chat-8a` | Smell that? |
| `chat-8b` | Pine needles. Suspicious. |
| `chat-9a` | Nice hat. |
| `chat-9b` | You are wearing the same one. |
| `chat-10a` | Shift change in ten. |
| `chat-10b` | Then stay alert for ten more. |
| `radio-1a` | Radio check, over. |
| `radio-1b` | Loud and clear, over. |
| `radio-2a` | Status report, over. |
| `radio-2b` | All quiet here, over. |
| `radio-3a` | What is your position? Over. |
| `radio-3b` | Still sweeping our sector. Over. |
| `radio-4a` | Anything on your end? Over. |
| `radio-4b` | Negative. Just snowmen. Over. |
| `radio-5a` | Cocoa run after this sweep? Over. |
| `radio-5b` | Focus. Radio discipline. Out. |
| `backup-1` | All units! Contact! Frog spotted, over! |
| `backup-2` | Engaging the frog! Need backup! |
| `coming-1` | Copy that! Moving in! |
| `coming-2` | On our way! Hold him there! |
| `coming-3` | Copy that, we are coming! |
| `missing-1` | Come in! Respond! |
| `missing-2` | They are not answering. Something is wrong, over. |
| `standdown-1` | All units, we lost the intruder. Resume patrol, over. |
| `standdown-2` | Frog has gone dark. All units, sweep your sectors, over. |
