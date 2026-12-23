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
| `search-1` | No presents. No carols. No joy. Just how I like it. |
| `search-2` | If you see any tinsel, stomp on it. |
| `search-3` | I can smell Christmas cheer. Disgusting. |
| `search-4` | Nobody delivers a present on my watch. |
| `contact-1` | Present! He has a present! Stop him! |
| `contact-2` | Christmas spirit, dead ahead! Grinch him! |
| `contact-3` | There is the frog! Steal his Christmas! |
| `flank-1` | Go around! Cut him off from that tree! |
| `flank-2` | Wrap him up! No bow! |
| `flank-3` | Drain his cheer! Every last drop! |
| `hit-1` | Ow! That was festive! |
| `hit-2` | Yuck! I felt a jingle! |
| `hit-3` | Agh! My heart grew a size! |
| `down-1` | Oh no... I feel... merry... |
| `down-2` | Tell the Grinch... I like... carols... |
| `down-3` | Is that... holiday cheer? Aah! |
| `lost-1` | Where did that jolly little pest go? |
| `lost-2` | He got away! Guard the tree! |
| `underfire-1` | Incoming cheer! Take cover! |
| `underfire-2` | He is shooting Christmas at us! |
| `noise-1` | Did you hear jingling? I hate jingling! |
| `noise-2` | That sounded jolly. Go and stop it! |
| `chat-1a` | What do you want for Christmas? |
| `chat-1b` | For it to be cancelled. |
| `chat-2a` | Why are we wearing these hats? |
| `chat-2b` | It is a disguise. Stop smiling. |
| `chat-3a` | I caught myself humming a carol. |
| `chat-3b` | I will pretend I did not hear that. |
| `chat-4a` | Did you steal the stockings? |
| `chat-4b` | And the candy canes. And the last crumb of cookie. |
| `radio-1a` | Christmas check, over. |
| `radio-1b` | No joy here. Perfect. Over. |
| `radio-2a` | Any carolers in your sector? Over. |
| `radio-2b` | One. I took his bells. Over. |
| `backup-1` | All units! Christmas is getting through! Send help! |
| `backup-2` | We have a present on the loose! Need backup! |
| `coming-1` | On our way! Save some Christmas for us to ruin! |
| `coming-2` | Copy that! Bah, humbug, and out! |
| `missing-1` | Come in! Please tell me you did not turn jolly! |
| `standdown-1` | We lost the frog. Back to hating Christmas, over. |
