// The card at rest on a backdrop, for picking a pattern:
//   BG=dots node record.mjs bg-still.mjs <dir> --stills 0,4000 --origin http://localhost:3470
const BG = process.env.BG ?? "lines";

export default {
  name: `bg-${BG}`,
  path: `/shot/?part=checklist-review&bg=${BG}&top=80&loop=18000`,
  zoom: 1.6,
  start: { x: 1060, y: 820 },
  async run(s) {
    await s.ev("window.__shotStart && window.__shotStart()");
    await s.wait(4100);
  },
};
