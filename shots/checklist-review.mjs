// Checklist review for Dribbble. Opens on the whole card at rest, then a pointer comes in: hovers down the rows,
// opens the failed rule, runs along its row so the column light slides from verdict to verdict, flags Termination
// as a question, types a note for it and sends. The card shrinks into the middle as "Review sent", fades, and comes
// in again, so the video loops. The result is checklist-review-4k.mp4 beside this file.
//
// Draw it with the dev server running (npm run dev, port 3470) and the recorder from FiltersUI:
//   node record.mjs shots/checklist-review.mjs draft.mp4 --origin http://localhost:3470
//   node record.mjs shots/checklist-review.mjs 4k.mp4 --scale 2.4 --hevc --origin http://localhost:3470
// BG=dots draws the dot field instead of the contour lines.

const LOOP = 18000;
const BG = process.env.BG ?? "lines";

const row = (n) => `.cr-item:nth-child(${n})`;
const name = (n) => ({ sel: `${row(n)} .cr-name`, ax: 0, dx: 46, ay: 0.55 });
/** A place in the grid: 1 Pass, 2 Fail, 3 Ask, 4 N/A. */
const cell = (n, k) => ({ sel: `${row(n)} .cr-cell:nth-child(${k + 1})`, ay: 0.56, dx: 1 });
const OUT = { x: 1060, y: 820 };

export default {
  name: "checklist-review",
  path: `/shot/?part=checklist-review&bg=${BG}&top=80&loop=${LOOP}`,
  zoom: 1.6,
  start: OUT,
  async run(s) {
    const wait = (ms) => s.wait(ms);
    const move = (to, ms, arc = 0.06) => s.move(to, ms, { arc });
    const click = () => s.click(90);

    await s.ev("window.__shotStart && window.__shotStart()");
    const begun = await s.ev("performance.now()");
    // The whole card, still.
    await wait(1100);

    // Down the rows: each one lights as the pointer passes.
    await move(name(1), 900, 0.08);
    await wait(260);
    await move(name(2), 380, 0);
    await wait(320);

    // Open the failed rule: why it failed, and the note the agent drafted.
    await click();
    await wait(1250);

    // Along its row: the light slides down each column and the label says what a press would do.
    await move(cell(2, 1), 700, -0.05);
    await wait(620);
    await move(cell(2, 2), 300, 0);
    await wait(520);
    await move(cell(2, 3), 300, 0);
    await wait(520);

    // Termination becomes a question: its mark fills, the counts roll, its row opens on an empty note.
    await move(cell(6, 3), 640, 0.04);
    await wait(420);
    await click();
    await wait(820);

    // Write the note.
    await move({ sel: `${row(6)} textarea`, ax: 0.18, ay: 0.5 }, 520, -0.05);
    await wait(160);
    await click();
    await wait(260);
    const words = "Can we make it 90 days?";
    await s.type(words, 62);
    await wait(700);

    // Send.
    await move({ sel: ".cr-key", ax: 0.56, ay: 0.56 }, 760, 0.06);
    await wait(260);
    await click();
    // The card shrinks straight into the middle of the frame as the success state comes in.
    await s.ev("window.__shotCenter('.cr-done')");
    await wait(1500);

    // Out, and in again from the first frame.
    await move(OUT, 800, -0.04);
    await s.ev("window.__shotReset()");
    await wait(1300);
    const spent = (await s.ev("performance.now()")) - begun;
    if (LOOP - spent > 0) await wait(LOOP - spent);
    console.log(`\nscene ran ${Math.round(spent)} ms of a ${LOOP} ms loop`);
  },
};
