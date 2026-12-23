// Who waits next to the Christmas tree of each place, and what they say once the present is under it. Each can
// have a recording in src/voices (mewmew-1, dukebear-1, ...); until then the browser's own speech reads the line.
// The models are in plush.js. After changing the lines, run `node tools/voice_placeholders.mjs`.
export const THANKS = 'Thank you for delivering the present, Mini Fergs!';
export const RESIDENTS = {
  //           height in metres (Fergs is 0.9)
  mewmew: { name: 'Mew Mew', height: 1.4, pitch: 1.55, rate: 1.0 },
  dukebear: { name: 'Duke Bear', height: 1.05, pitch: 0.85, rate: 0.98 },
  biglion: { name: 'Big Lion', height: 1.65, pitch: 0.55, rate: 0.92 },
  pika: { name: 'Pika', height: 1.0, pitch: 1.85, rate: 1.1 },
};
for (const [who, r] of Object.entries(RESIDENTS)) r.line = { id: `${who}-1`, text: THANKS };
