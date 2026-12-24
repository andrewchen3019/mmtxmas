# Bear voices

Every line the bears say has a recording here. The `.wav` files that came with the game are silent placeholders:
until a line is recorded, the game only shows its caption.

To add a recording, save it here under the name in the table, as `.mp3`, `.wav`, `.ogg` or `.m4a`
(for example `contact-1.mp3`). A `.wav` replaces the placeholder. Any other format is used instead of the
placeholder, which can stay or go. Then restart `npm run dev` or build again.

Record the plain voice, with little silence at either end. The game makes it quieter with distance, muffles it
through walls, moves it left or right, varies the pitch a little from bear to bear and adds the walkie-talkie sound.
It also brings every line to the same loudness and makes it a little brighter (`SOLDIER` in `src/voiceFx.js`).

The lines are in `src/bearLines.js`. After changing them, run `node tools/voice_placeholders.mjs` to update this
folder.

| File name | Line |
| --- | --- |
| `patrol-1` | All clear here. Keep moving. |
| `noise-1` | I heard a shot. Go check it out! |
| `underfire-1` | Someone is shooting at us! |
| `contact-1` | I see him! Open fire! |
| `contact-2` | There he is! Get him! |
| `attack-1` | Keep shooting! Do not let him get away! |
| `search-1` | He must be close. Keep looking. |
| `lost-1` | I can not find him. Back to patrol. |
| `hit-1` | I am hit! |
| `down-1` | I am down! |
| `backup-1` | We found the frog! Send backup! |
| `coming-1` | Copy that. We are on our way. |

## The intro

The lines of Brown Bear and Gogo work the same way, and are in `src/introLines.js`. Until one is recorded, the
browser's own speech reads it out. The scene waits for each recording to end.

Record these plain too. When it loads them, the game makes Gogo's voice deeper, makes Brown Bear sound as if he
speaks into a microphone, and brings every line to the same loudness. The settings are in `src/voiceFx.js`.

| File name | Speaker | Line |
| --- | --- | --- |
| `brownbear-1` | Brown Bear | Hello, Mini Fergs! Today we have a special mission! |
| `brownbear-2` | Brown Bear | Your mission is to ride a sleigh to deliver presents to these four locations. |
| `brownbear-3` | Brown Bear | To Mew Mew Tower in Mew Mew City, |
| `brownbear-4` | Brown Bear | to Duke University, |
| `brownbear-5` | Brown Bear | to Big Lion’s Volcano, |
| `brownbear-6` | Brown Bear | and to Pika’s Castle. |
| `brownbear-7` | Brown Bear | In each location there will be a Christmas tree that you will place a present under. |
| `gogo-1` | Gogo | Mwahahahaha! I hate Christmas. |
| `gogo-2` | Gogo | You’ll never be able to deliver the presents |
| `gogo-3` | Gogo | when my Bear Soldiers will be waiting in every location, ready to attack! |
| `brownbear-8` | Brown Bear | Remember to collect Jolly Coins while riding in your sleigh and in the locations. |
| `brownbear-9` | Brown Bear | You can use Jolly Coins as ammo for your Jolly Blasters. |
| `brownbear-10` | Brown Bear | The Bear Soldiers can’t stand jollyness! |
| `brownbear-11` | Brown Bear | Also, remember to collect health potions to heal! |
| `brownbear-12` | Brown Bear | Good luck, and let the mission begin! |

## By the Christmas trees

What the residents say when Mini Fergs has placed the present works like the intro, and is in `src/residents.js`.

| File name | Speaker | Line |
| --- | --- | --- |
| `mewmew-1` | Mew Mew | Thank you for delivering the present, Mini Fergs! |
| `dukebear-1` | Duke Bear | Thank you for delivering the present, Mini Fergs! |
| `biglion-1` | Big Lion | Thank you for delivering the present, Mini Fergs! |
| `pika-1` | Pika | Thank you for delivering the present, Mini Fergs! |
