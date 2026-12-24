// Makes a silent placeholder in src/voices for every bear line that has no recording yet, and
// rewrites the list of lines in src/voices/README.md. Never touches an existing recording.
import { existsSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { LINES } from '../src/bearLines.js';
import { SCRIPT, SPEAKERS } from '../src/introLines.js';
import { RESIDENTS } from '../src/residents.js';

const dir = new URL('../src/voices/', import.meta.url);
mkdirSync(dir, { recursive: true });
const have = new Set(readdirSync(dir).map((f) => f.replace(/\.\w+$/, '')));

// 0.05 s of silence
const n = 400, wav = Buffer.alloc(44 + n, 128);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + n, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28);
wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(n, 40);

const rows = [], ids = new Set();
for (const [kind, list] of Object.entries(LINES)) {
  list.forEach((text, i) => {
    const id = `${kind}-${i + 1}`;
    ids.add(id);
    rows.push(`| \`${id}\` | ${text} |`);
    if (!have.has(id)) writeFileSync(new URL(`${id}.wav`, dir), wav);
  });
}
const spoken = (id, name, text) => {
  ids.add(id);
  if (!have.has(id)) writeFileSync(new URL(`${id}.wav`, dir), wav);
  return `| \`${id}\` | ${name} | ${text} |`;
};
const intro = SCRIPT.map(({ id, who, text }) => spoken(id, SPEAKERS[who].name, text));
const thanks = Object.values(RESIDENTS).map(({ name, line }) => spoken(line.id, name, line.text));
for (const f of have) if (!ids.has(f) && f !== 'README') console.log(`no line uses ${f}`);
writeFileSync(new URL('README.md', dir), `# Bear voices

Every line the bears say has a recording here. The \`.wav\` files that came with the game are silent placeholders:
until a line is recorded, the game only shows its caption.

To add a recording, save it here under the name in the table, as \`.mp3\`, \`.wav\`, \`.ogg\` or \`.m4a\`
(for example \`contact-1.mp3\`). A \`.wav\` replaces the placeholder. Any other format is used instead of the
placeholder, which can stay or go. Then restart \`npm run dev\` or build again.

Record the plain voice, with little silence at either end. The game makes it quieter with distance, muffles it
through walls, moves it left or right, varies the pitch a little from bear to bear and adds the walkie-talkie sound.
It also brings every line to the same loudness and makes it a little brighter (\`SOLDIER\` in \`src/voiceFx.js\`).

The lines are in \`src/bearLines.js\`. After changing them, run \`node tools/voice_placeholders.mjs\` to update this
folder.

| File name | Line |
| --- | --- |
${rows.join('\n')}

## The intro

The lines of Brown Bear and Gogo work the same way, and are in \`src/introLines.js\`. Until one is recorded, the
browser's own speech reads it out. The scene waits for each recording to end.

Record these plain too. When it loads them, the game makes Gogo's voice deeper, makes Brown Bear sound as if he
speaks into a microphone, and brings every line to the same loudness. The settings are in \`src/voiceFx.js\`.

| File name | Speaker | Line |
| --- | --- | --- |
${intro.join('\n')}

## By the Christmas trees

What the residents say when Mini Fergs has placed the present works like the intro, and is in \`src/residents.js\`.

| File name | Speaker | Line |
| --- | --- | --- |
${thanks.join('\n')}
`);
console.log(`${ids.size} lines`);
