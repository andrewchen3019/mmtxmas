# Mini Fergs' Christmas Adventure

A 3D Christmas stealth adventure for the browser, built with [Three.js](https://threejs.org/).

It's Christmas Eve in **Animal Land**. Mini Fergs the frog flies the Mew Mew sleigh high above
the snowy night-time landscape and delivers a present to four places. At each one, Fergs has to find the
Christmas tree, where the one who lives there is waiting, while dodging bear security guards armed with Grinch guns.

## Play

```bash
npm install
npm run dev
```

Then open the URL Vite prints. To make a static build, run `npm run build`. The output goes to `dist/`.

## The intro

**Start** on the home screen opens with a one-minute scene: Brown Bear gives Mini Fergs his mission from a Christmas
broadcasting booth, and Gogo cuts in from his lair with his Bear Soldiers. **Skip intro** or `Esc` goes straight to
the sleigh. The script, with its camera shots and gestures, is in `src/introLines.js`. The browser's own speech reads
the lines out until there are recordings of them (see `src/voices/README.md`).

## On a phone or tablet

Open the same address in the phone's browser and hold it sideways. The left thumb is a stick (walk, fly, steer the sled), dragging on the
right looks around, and the buttons in the corner change with what Fergs is doing. Doors, elevators and presents get a red
button of their own. The menu at the top right has the controls, sound, music, graphics quality, full screen and the way back
to the sleigh. On an iPhone, **Share → Add to Home Screen** is the way to full screen.

To try it from the computer you develop on, run `npm run dev -- --host` and open the "Network" address on a phone in the same Wi-Fi.
`?touch=1` in the address shows the touch controls on a computer. It is all in `src/touch.js`. Phones start at medium
graphics quality with smaller textures, to stay within their browser's memory.

## How to play

**Health and jollyness**

Health keeps Fergs alive. It is full (100) at the start of every scene. At 0 he dies and the scene starts again.
Jollyness is the number of shots left in the Jolly Blaster. It starts at 50, has no upper limit, and carries over between the
sleigh and the scenes. With none left the gun won't fire.

| What happens | Health | Jollyness |
| --- | --- | --- |
| Get hit by a bolt from a Grinch gun (bears fire bursts of three) | −3 | |
| Stand within reach of a bear | −3 a second | |
| Use a health potion | +40 | |
| Collect a Jolly coin, on the sleigh or on foot | | +3 |
| Fire the Jolly Blaster | | −1 |

Health potions are stored when you pick them up, and one is used by itself whenever health drops below 60. They
carry over between scenes. Some lie around in every scene, and the last bear of each squad drops one. Every
defeated bear drops 5 coins. Five hits with the Jolly Blaster defeat a bear.

Restarting a scene gives back the potions and jollyness Fergs arrived with (at least 50). The
numbers are in `JOLLY` and `HEALTH` at the top of `src/jolly.js`.

**On the sleigh (overworld)**

| Key | Action |
| --- | --- |
| `W` / `S` | Throttle up / down |
| `A` / `D` | Bank left / right to turn |
| `Space` / `C` | Climb / descend |
| Mouse drag | Look around 360°. Scroll to zoom |
| `I` / `H` | Open the flight info / controls panel (or click it). On foot `I` opens the location's description |
| `V` | Switch to Fergs' own eyes |
| `F` | Autopilot to the nearest place |
| **LAND AT…** button | Land and start that delivery. It appears within 2 km of a red beacon, at any height |

The sleigh flies like a plane, about 7,500 ft above Animal Land, and the HUD shows altitude,
airspeed and heading. It can crash: fly into a mountain, the ground, the sea or a building and it explodes with
Mini Fergs on board. The "You Died" screen makes you restart the flight, with the jollyness he took off with
(at least 50); presents already delivered stay delivered. A warning shows, and a cockpit voice calls "PULL UP", when something is in the way,
and the autopilot steers over the mountains by itself. Below is a satellite-style view of a snowy winter landscape at night: city
and town lights, roads, forests, farmland, frozen lakes and seas with pack ice, the Frostpaw
mountains and the glowing lava of Big Lion's Volcano, all stretching to a flat, hazy horizon. The
weather changes with the region: snow over the city and Duke University, embers
around the volcano and a blizzard over the peaks. The world wraps around, so you can keep flying.

Landing plays a short **establishing shot** of the place, with a card that says where the
Christmas tree is. Press **Start sneaking** when you're ready.

**Delivering presents (stealth scenes)**

| Key | Action |
| --- | --- |
| `W A S D` | Move (relative to the camera) |
| Mouse | Look (click to lock the mouse, `Esc` to free it) |
| `Shift` | Sneak. Guards notice you from less far away, and you can't be seen at all while sneaking inside a bush |
| Left click or `F` | Fire the Jolly Blaster at the aiming mark (hold to keep firing). The mark turns red when it is on a bear |
| `Space` | Jump |
| `E` | Place the present under the tree. Also opens and closes doors and works the elevators |
| `Q` | Go back to the sleigh |
| `G` | Change graphics quality (works on the sleigh too) |

- The tree is always in the same place, deep inside the building, and the one who lives there waits next to it. The
  **Christmas Tree Sense** meter gets hotter as you get closer. The location's name in the corner opens (`I`) into directions and a
  description of the place.

  | Place | The tree | Who is waiting |
  | --- | --- | --- |
  | Mew Mew Tower | The bedroom of penthouse 4904, on floor 49 | Mew Mew |
  | Duke University | Dorm room F209 in the Craven quad | Duke Bear |
  | Big Lion's Volcano | Inside the observatory, under the dome | Big Lion |
  | Pika's Castle | The blue bedroom, at the far end of the gallery upstairs | Pika |
- Once the present is under the tree they say "Thank you for delivering the present, Mini Fergs!" The browser's own
  speech reads it until there are recordings (see `src/voices/README.md`).
- There are 26 to 32 bears in every scene. They roam in squads of two or three, somewhere new every visit.
- The bears think like the ones in Gogo Tower. They see all round, about 22 m outdoors and 13 m indoors, and see
  further once they are alerted. A squad shares what it knows: if one spots you, all of them come.
- They hear your Jolly Blaster, and walls muffle it. Squads in earshot come to look, and a bear that is hit or
  narrowly missed knows where the shot came from.
- A squad that finds you calls for help on the radio, and the nearest other squad comes. What
  the bears say is always true: listen for whether they see you, are
  still looking, or have given up.
- Up close they side-step while firing bursts. Bears run faster than Fergs, but a hit makes them reel for a
  moment. Walls, rocks and trees stop their bolts. If they lose sight of you they search for about
  13 seconds, then go back to their rounds.

**The four scenes**

1. **Mew Mew Tower.** Modelled on Vancouver House (BIG) from its permit drawings and photographs: a thin
   triangle at the ground, squeezed between a bridge and the street, that grows floor by floor into a full
   rectangle at the top. Shifting boxes on the west side, stepped terraces on the east and a white screen on the
   south, all with copper soffits; wedge-shaped podium buildings, and a spinning chandelier under the bridge.
   Walk up Howl Street to the front door, take the low-rise elevator to floor 20 (swimming pool, library, a pool table to play on, gym and
   bar), walk around the core to the penthouse elevator and ride it to floor 49: the tree is in the
   bedroom of penthouse 4904, at the south end of the hall. The code is in `src/levels/vhouse.js` and `src/levels/vancouver/`.
2. **Duke University.** The West Campus at 1:1 scale on its surveyed plan: the Chapel
   with its cloisters and floodlit tower, Abele Quad and the James B. Duke statue, West Union (the
   Brodhead Center) with its tower, cloister and lit glass dining hall, the Bryan Center plaza bridging
   Union Drive and the garden below, the traffic circle and tree-lined Chapel Drive, the
   Crowell clock tower and twin-arched gate, Kilgo, Craven and Few quads, Rubenstein and Perkins
   libraries, Old Chem with its triple-arched loggia, Allen, Social Sciences, Reuben-Cooke and the
   twin-turreted Davison Building. The lawn below the clock
   tower is raised on a terrace, reached by central steps or through an archway at either side. Façades, stonework, bluestone walks and planting were checked against
   street-level panoramas. The tree is in a second-floor dorm
   room in House F of the Craven quad: walk down the long quad towards the clock tower, climb the steps
   to the raised lawn, go in through the gothic doorway marked F on the left and take the stairs at the
   far end of the corridor. Front doors swing open by themselves as Fergs walks up. Each house door carries its quad's shield (`src/levels/duke/shields.js`), and the Bryan Center and West Union are built by hand. West Union (`westunion.js` outside, `westinside.js` inside) follows the architects' published floor plans on four levels: a glass core hung with cedar shelves between skylit streets, JB's and the Skillet in the Great Hall, Ginger + Soy and Gyotaku in the Cambridge Inn, Il Forno, Tandoor, Sprout and Farmstead round the core, the Cafe, the Devil's Krafthouse and Panera a floor down with a patio that runs in under the plaza, the Chef's Kitchen, balconies and glass bridges above, the Commons with its terrace on top, and rooms under the south roof and in the tower. Which stall stands where round the core, the back kitchens and the furniture of the meeting rooms are guesses. The Bryan Center (`bryan.js` outside, `bryaninside.js` inside) follows photographs and REID Architecture's sections: a glass entrance cube on the plaza, the University Store and It's Thyme on the top floor, the Landing half a storey down with its patio, McDonald's, the vending room and the Gothic Grill below, a basement, an elevator, three theaters, and doors to the plaza, the roundabout and the sunken court on the garage side. The theaters, offices and meeting rooms are a guess. Craven follows its floor plans (`tools/gen_craven.py` turns the plan PDF into
   `src/levels/duke/craven.json`); houses E and F are furnished from them. The corridor and room F209 are
   deliberately roomier than the plans (see the top of `craven.js`), so Fergs and the camera have space.
   Every building on campus can be entered and explored from the ground floor to the top one: the Chapel
   (`chapel.js`), the libraries, the pool and courts of Wilson, lecture halls, labs, offices and
   dorm rooms. `src/levels/duke/interiors.js` lays the rooms out inside each surveyed outline when Fergs comes near and
   `rooms.js` furnishes them; the dormitories follow their floor plans storey by storey (`dorms.json`: rooms, corridors, stairs and door swings on a half-metre grid), Craven E and F are built from theirs by hand with washrooms fixture by fixture (`restroom.js`), and every other building's rooms are invented. Beds, hedges, courtyard trees and garden chairs round the dormitories come from `planting.js`. Fronts picked out
   from photographs are in `details.js`. No usable photographs were found for Sanford, Teer, Keohane 4, Wilkinson, Fitzpatrick, Hudson, the
   Telecommunications and Intramural buildings: their outlines are surveyed, their walls and heights estimated.
   Across Towerview Road, past the tents of Krzyzewskiville, stands **Cameron Indoor Stadium** (`cameron.js`), with Card Gymnasium and Wilson Recreation Center (`wilson.js`) next door: surveyed
   footprint, with heights and the inside estimated from photographs. Press `E` next to Duke Bear on the court for a
   game to 11: hold `Space` to shoot and let go in the green, jump with `Space` to block, steal with `E`, stop with `Q`.
   With the ball, `E` is a dribble move: a crossover, a spin with `W`, a step-back with `S`, behind the back when standing
   still. A tap of `Space` is a pump fake; near the rim he dunks or lays it up. A green ring shows where a rebound comes
   down, and after taking Duke Bear's miss or stealing the ball it has to go back out past the arc;
   a steal does not stop play. `Shift` sprints until he is out of breath. Hold `C` to post up: Fergs turns his back and pushes Duke Bear towards
   the basket, then `Space` is a hook shot or a dunk and `E` rolls off him. Before the game choose Worst ever, Easy, Normal, Hard, All-Star or Best ever, or rate each of his skills
   (finishing, mid-range, three-point, ball handling, strength, on-ball defense, steal, block, speed, stamina) from 0 to 100. The blue bar is his energy: with little stamina his other skills fade. Fadeaways from far out have a tiny green zone, and jumping as he goes up at the rim can block him. `R` shows the last big play again in slow motion.
   The first win of a visit earns three health potions.
   It can also be started with **Minigames** on the home screen, like the mini golf, pool and sled ride; nothing won there counts in the adventure.
   `?play=basketball` (or `golf`, `pool`, `sled`) at the end of the address goes straight there.
3. **Big Lion's Volcano Observatory.** Climb the volcano, whose summit stands above a moonlit sea of cloud. The
   observatory is a concrete drum under a steel dome with its shutter open: inside are a one-metre reflector on a
   fork mount, the volcanologists' control desk, drum seismographs that are still drawing, and instrument racks. Around it stand
   the seismic vault, the generator hut, a lattice mast, a dish and GNSS stations on the slopes; fumaroles steam and the crater's plume bends with the wind. Rivers of lava run round it in carved channels,
   with rafts of dark crust drifting and cracking open over the glowing melt, and the
   crater and the hottest pools erupt in lava fountains. Jump across the rocks circling in an eddy of each river (`rafts.js`; the middle river also has a railed stair-bridge). They carry Fergs along and flip over if he lands on them too hard. Boulders are solid to their exact shape. Touching lava is deadly: Fergs burns up, and the "You Died" screen
   makes you restart the scene. The guards won't step in it either.
4. **Pika's Castle.** Balintore Castle in Angus (William Burn, 1860), rebuilt at full size on the summit
   of a jagged, snowy mountain. Climb the switchback trail and go in through the Jacobean doorway. Room
   sizes, storey heights, windows, turrets and roofs follow the 2007 measured survey, and the stone and
   the rooms follow the photographs. You can explore the entrance hall, the double-height Great Hall, the
   drawing room, dining room, library and serving room, then climb the round stair to the bedroom floor
   and look down into the hall from the gallery. The kitchen offices can only be seen from outside.
   Plans of it are in `floorplans/`.
   Once the present is under the tree, Fergs has to get home: he rides **Pika's sled** down the far side of the
   mountain (`src/levels/sled/`), 1.4 km of bends between lanterns, to where the Mew Mew sleigh is parked. Steer with `A` `D`, lean
   forward with `W`, brake with `S` and hop over logs with `Space`. Trees, rocks and logs cost health, ramps send him flying
   and snowmen burst. Leave with `Q` and the ride is waiting the next time you land. After the ending
   the sled by the castle gate can be ridden as often as you like. `?play=sled` goes straight to it, for testing.

**Music**

The songs in `public/music/` play one after the other, round and round, for as long as the game runs. To add one, put
the file there (`.mp3`, `.m4a`, `.ogg`, `.wav`…). They play in order of file name, and the name is the title shown:
`02 - let_it_snow.mp3` is "Let It Snow". A built copy of the game has to be built again to pick up a new song.

| Key | Action |
| --- | --- |
| `P` | Music on / off |
| `N` / `B` | Next / previous song |
| `M` | Mute / unmute all sound |

The buttons at the bottom right do the same as `P`, `N` and `B`. The death screen shows
`public/death/funeral_portrait.png` and plays `public/death/chopin_funeral_march.mp3`.

To hang your own pictures in the castle's gilt frames, replace the files in `public/paintings/` (its README lists every
frame; `floorplans/pikas-castle-paintings.jpg` shows which is which).

Fergs and the bears leave real footprints in the snow, and in the volcano's ash: they are pressed into a height map
(`src/tracks.js`) that dents and shades the ground. The snowbanks of Mew Mew City are heavy going, and open up into a path
where somebody has waded through.

Mew Mew Tower has elevators with working doors and call buttons, and every scene has
its own sound, made from real field recordings. Steps match the ground (snow, slush, stone, wood, carpet, tile,
metal, gravel) for Fergs and for the bears; cars, owls, wolves, the Chapel bell, hearths, steam vents, lava and
gunfire are heard from where they are, duller with distance and through walls; and every kind of room rings in its
own way and shuts out the weather. It is best with headphones.

Deliver all four presents to finish the game. In the ending everybody, Gogo and his Bear Soldiers included, celebrates
round a Christmas tree in the snow. After it, choose **Keep exploring** to fly on: you can land at any of the four places
and look around, with no bears and the presents already under the trees.

> **Testing note:** set `BEARS_ENABLED = false` near the top of `src/level.js` to play without guards.

## Graphics

The scenes use physically based materials, tileable texture sets, a moonlit night sky with
image-based lighting, soft shadows, ambient occlusion (N8AO), bloom, ACES tone mapping and SMAA.

There are three quality levels: **high**, **medium** and **low**. The game lowers the level by itself
if the frame rate drops. Press `G` to choose one yourself, or add `?quality=low` (or `medium`/`high`)
to the URL.

## Project layout

```
public/models/      Mini Fergs and the Mew Mew sleigh (converted from the original .blend files to .glb)
src/main.js         Game flow: title, overworld, levels, health and jollyness, deaths, deliveries, ending
src/intro.js        The intro: the broadcasting booth, Gogo's lair, camera moves and playback
src/ending.js       The ending: everybody round the Christmas tree
src/introLines.js   The intro's script
src/plush.js        Brown Bear, Gogo and the residents by the trees: loads them, draws their fur and animates them
src/residents.js    Who waits by the tree in each place, and what they say
public/snapshots/   Pictures of the four places for the intro (tools/gen_snapshots.mjs)
src/overworld.js    The flight view: ground shader, landmarks, beacons, flight model and HUD
src/terrain.js      The ground under the sleigh: height map and the mesh that follows the camera
src/explosion.js    The sleigh's crash
src/worlddata.js    Overworld layout (destinations, city grid, campus, towns), generated by gen_world.py
src/level.js        Stealth engine: player controller, collisions, bear AI and path-finding, camera, HUD
src/tracks.js       Footprints of Fergs and the bears, paths through snowbanks, and the snow that feet kick up
src/drifts.js       The ploughed snowbanks
src/jolly.js        Health and jollyness rules, coins, potions, the Jolly Blaster, and the bolts both guns fire
src/bearTalk.js     When the bears talk to each other and over the radio
src/bearLines.js    What they say
src/voiceFx.js      Makes Gogo's voice deeper and puts Brown Bear on a microphone
src/voices/         Recordings of the bears' lines (silent placeholders for now; see its README)
src/builder.js      Helpers that levels use to lay out walls, bushes, lamps, terrain, patrols, the tree and who waits by it
src/levels/         The four scenes (city, university, volcano, mountain) and shared props
src/levels/billiards.js  Pool on the table in the Sky Lobby (the balls: billiardBalls.js), also for potions
src/levels/golf.js  The mini golf game on the simulator in the Sky Lobby: five holes that pay out health potions
src/levels/skyline.js  The city round Mew Mew Tower: street grid, traffic, buildings and their roofs, harbour, mountains
src/levels/observatory.js  The volcano observatory: drum, dome, telescope, control room, huts, mast and stations
src/levels/volcanoscape.js  Round the volcano: broken rock, smoke and steam, lower flanks, sea of cloud, distant peaks
src/levels/hoops.js  One-on-one basketball with Duke Bear in Cameron Indoor (rules, ball and Duke Bear's play: hoopsMatch.js, instant replay: hoopsReplay.js)
src/levels/duke/    West Campus: gothic building kit, buildings and Chapel, West Union and its plaza, traffic circle, surveyed footprints
src/levels/sled/    The sled run down from Pika's Castle: course.js (slope, obstacles, physics), ride.js (the scene), model.js
src/levels/balintore/  Pika's Castle: geometry kit, exterior, interior, furniture and painted textures
src/models.js       Procedural models (bear guards, Santa hats, Christmas trees, presents) and the GLB loading
src/weather.js      Snow, blizzard, rain, embers, sand and frost particles
src/audio.js        The sound engine: loads the recordings, places them in 3D (distance, walls, reverb), and effects.
                    What is heard in a scene is in the `soundscape()` of its level, the sleigh and the intro
src/music.js        The playlist (public/music) and the funeral march of the death screen (public/death)
src/acoustics.js    The rooms' reverbs, how much of the outdoors they let in, and their hum
src/sounds.json     Where the takes and loops are in public/sounds (written by tools/gen_sounds.py)
public/sounds/      Public-domain (CC0) recordings, cut and mastered; their authors are in its CREDITS.md
src/merge.js        Merges static meshes to reduce draw calls
src/burn.js         Fergs burning up and dissolving when he touches lava
src/materials.js    Triplanar PBR surfaces (snow, rock, brick, stone…), lava, foliage cards, rocks
src/sky.js          Night sky shader (stars, Milky Way, moon) and the environment map built from it
src/render.js       Post-processing pipeline, quality levels and automatic quality
src/bloom.js        The glow round bright lights
src/shade.js        Soft shadows on the ground under Fergs and the bears
src/flora.js        Fir trees and shrubs made of needle and leaf cards
public/textures/    Texture sets (colour, normal, AO/roughness/height)
tools/export_characters.py  Converts the characters' .blend files to .glb and .fur
tools/gen_snapshots.mjs  Takes the intro's pictures from the real scenes
tools/gen_sounds.py  Downloads the recordings and cuts public/sounds from them (Python with numpy and scipy, and ffmpeg)
tools/gen_textures.py  Generates most of the texture sets (Python with numpy, scipy and Pillow)
tools/gen_duke_stone.py  Generates the Duke stone texture (dukestone_*)
tools/gen_balintore_stone.py  Generates the castle's rubble, dressed stone and oak (balintore_*, sandstone_*, oak*)
tools/gen_castle_plans.cjs  Draws floorplans/pikas-castle-* from the scene itself
tools/gen_flagstone.py  Generates the bluestone paving texture (flagstone_*)
tools/gen_world.py  Generates the overworld map: colour, night lights, normals and heights
```

**Texture credits.** Most textures are generated procedurally by `tools/gen_textures.py`. The ice
set is *Ice002* from ambientCG (CC0). The water normals, lava, cloud and moon textures come from the
three.js examples (MIT).

**Map credits.** `src/levels/duke/athletics.json` (the campus west of Towerview Road) is © OpenStreetMap contributors, ODbL. Building footprints and paths in `src/levels/duke/campus.json` come from Overture
Maps, © OpenStreetMap contributors, Overture Maps Foundation, available under the ODbL.
The Davison Building outline is approximate: it was placed by eye from satellite imagery. Google
Street View was used only as visual reference; no Google imagery is included in this project.
West Union's rooms follow the floor plans and photographs of Grimshaw's 2016 renovation on [ArchDaily](https://www.archdaily.com/801457/west-campus-union-grimshaw)
and in [Architectural Record](https://www.architecturalrecord.com/articles/11970-duke-universitys-west-campus-union-by-grimshaw).
Its elevations were checked against the photographs in Wikimedia Commons'
[Brodhead Center category](https://commons.wikimedia.org/wiki/Category:Brodhead_Center), and those of Allen, Card Gymnasium, Old Chemistry,
Page, the Divinity School, Perkins, Bostock, Rubenstein Hall, Social Sciences and Reuben-Cooke against other photographs there; none are included.

The `.glb` models were exported from the supplied Blender files with Blender's glTF exporter.
Mini Fergs was decimated to 35% to keep the download small.
