# Mini Fergs' Christmas Adventure

A 3D Christmas stealth adventure for the browser, built with [Three.js](https://threejs.org/).

It's Christmas Eve in **Animal Land**. Mini Fergs the frog flies the Mew Mew sleigh around the
tiny night-time planet and delivers a present to four places. At each one, Fergs has to find the
hidden Christmas tree while staying out of sight of the bear security guards.

## Play

```bash
npm install
npm run dev
```

Then open the URL Vite prints. To make a static build, run `npm run build`. The output goes to `dist/`.

## How to play

**On the sleigh (overworld)**

| Key | Action |
| --- | --- |
| `W` / `S` | Speed up / slow down |
| `A` / `D` | Steer |
| Mouse drag | Look around 360°. Scroll to zoom |
| `V` | Switch to Fergs' own eyes |
| `F` | Autopilot to the nearest delivery |
| Click a glowing red button | Land and start that delivery |

The landscape below changes as you fly: snowy Mew Mew City, rainy Lion University, the ash and
embers of Mount Roarfire, the blizzards of Frostpaw Peaks, Whisker Woods, the Purrsian Dunes,
the oceans and the poles.

**Delivering presents (stealth scenes)**

| Key | Action |
| --- | --- |
| `W A S D` | Move (relative to the camera) |
| Mouse | Look (click to lock the mouse, `Esc` to free it) |
| `Shift` | Sneak. Guards see you from less far away, and you can't be seen at all while sneaking inside a bush |
| `Space` | Jump |
| `E` | Place the present under the tree |
| `Q` | Go back to the sleigh |
| `G` | Change graphics quality (works on the sleigh too) |

- The tree is hidden in a random spot from a set of candidates. The **Jingle sense** meter gets
  hotter, and the bells ring faster, as you get closer to it.
- Each guard's glowing cone shows where it is looking. A guard who sees you gets suspicious (`?`),
  then chases you (`!`). If one catches you, Fergs is **arrested** and the scene starts again.
  Break line of sight and hide until the guards give up.

**The four scenes**

1. **Mew Mew City Apartments.** A street surrounded by skyscrapers, and an apartment building with a
   lobby, a hallway and five apartments. There is a front door and two side doors.
2. **Lion University.** A gothic campus (inspired by Duke University's West Campus) with a guarded
   gate, a quad, cloisters, a library, a chapel with a tall tower, and gardens with a frozen,
   slippery pond.
3. **Mount Roarfire Observatory.** Climb the volcano. Rivers of lava wrap around it, and you cross
   them on bridges or by jumping across stepping stones. Lava sends you back to the last safe spot,
   and the guards won't step in it either.
4. **Frostpaw Mountain Lodge.** Climb rocky and icy ledges, cross a bottomless crevasse, and choose
   between a guarded staircase and a tricky ledge climb to reach the lodge at the summit. Long falls
   hurt.

Deliver all four presents to finish the game.

> **Testing note:** the bear guards are currently switched off. Set `BEARS_ENABLED = true` near the
> top of `src/level.js` to bring them back.

## Graphics

The scenes use physically based materials, tileable texture sets, a moonlit night sky with
image-based lighting, soft shadows, ambient occlusion (N8AO), bloom, ACES tone mapping and SMAA.

There are three quality levels: **high**, **medium** and **low**. The game lowers the level by itself
if the frame rate drops. Press `G` to choose one yourself, or add `?quality=low` (or `medium`/`high`)
to the URL.

## Project layout

```
public/models/      Mini Fergs and the Mew Mew sleigh (converted from the original .blend files to .glb)
src/main.js         Game flow: title, overworld, levels, arrests, deliveries, ending
src/overworld.js    The planet, biomes, weather, the sleigh and the landing buttons
src/level.js        Stealth engine: player controller, collisions, bear AI and path-finding, camera, HUD
src/builder.js      Helpers that levels use to lay out walls, bushes, lamps, terrain, patrols and tree spots
src/levels/         The four scenes (city, university, volcano, mountain) and shared props
src/models.js       Procedural models (bear guards, Santa hats, Christmas trees, presents) and the GLB loading
src/weather.js      Snow, blizzard, rain, embers, sand and frost particles
src/audio.js        Small WebAudio synth for bells, music and alerts
src/merge.js        Merges static meshes to reduce draw calls
src/materials.js    Triplanar PBR surfaces (snow, rock, brick, stone…), lava, foliage cards, rocks
src/sky.js          Night sky shader (stars, Milky Way, moon) and the environment map built from it
src/render.js       Post-processing pipeline, quality levels and automatic quality
src/flora.js        Fir trees and shrubs made of needle and leaf cards
public/textures/    Texture sets (colour, normal, AO/roughness/height)
tools/gen_textures.py  Generates most of the texture sets (Python with numpy, scipy and Pillow)
```

**Texture credits.** Most textures are generated procedurally by `tools/gen_textures.py`. The ice
set is *Ice002* from ambientCG (CC0). The water normals, lava, cloud and moon textures come from the
three.js examples (MIT).

The `.glb` models were exported from the supplied Blender files with Blender's glTF exporter.
Mini Fergs was decimated to 35% to keep the download small.
