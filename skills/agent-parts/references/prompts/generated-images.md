# Generated images

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

The agent made four images. Take one large with variations under it, or put two under one line and drag it to compare. Whatever is chosen is always clear, and every variation says which image it came from.

**Use when:** The agent makes pictures (a poster, a cover, a product shot) and the person chooses: one of a few takes, a closer variation of one, or the better of two.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/generated-images.json`
- The files it adds: `components/agent-parts/gen-images.tsx` and `gen-images.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/generated-images/

## What it does

- Makes the four one by one: each square shimmers quietly until its picture fades in.
- Numbers every image, and shows Use, Vary and Look closer over the one under the pointer or the keyboard. On a touch screen they are always there.
- Use grows the image out of its place in the grid and makes four subtle variations under it; Vary makes strong ones. A Subtle or Strong switch makes them again.
- Writes “From 2” under every variation, and on the large image once a variation is chosen, so nothing loses where it came from.
- Shows the chosen one pressed into the card with a small check in its corner, and the large image is always that one. Pressed again, a variation goes back to the image it came from.
- Compare marks two images, then lays them under one line that the pointer drags or the arrow keys move.
- Use this says where the image went, with a green Used pill; Download’s arrow turns into a check for a moment, once the download is done.
- Moves focus to the card’s head when the control under it goes, and says each change once to a screen reader.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build a "Generated images" card for an AI agent chat: the agent made four images, and the person picks one, asks for variations of it, or compares two.

The person asked for a riso poster for Okapi Print Studio’s open day. The usual way is four pictures in a row and a "Which one?" that the person answers in words, then a second row of variations nobody can trace back. Here every image has a number, the one chosen is always pressed in with a check, and every variation says which image it came from.

The card:
- At most 440px wide, padding 20, radius 20, #1b1b1b with a 1px ring at 6% white and a soft shadow. Words #f2f2f2, soft rgba(214, 214, 214, 0.62).
- Head: the title, 15px semibold on 24px ("Open day poster"), and under it, 2px down, in soft 13/18: "Riso print, 1080 × 1080". At the head's right, centred on both lines, one small raised key, 28px, radius 8, 13px, as wide as its words: "Compare", there once all four are made.
- 16px down, a square stage the card’s width. In it the four images, two by two, 8px apart, radius 12, each, once made, with its number in its bottom-right corner, 8px in: a tag 20px tall, radius 6, #0c0c0c, 12px medium white.
- On the image under the pointer or the keyboard: "Use" and "Vary" at its bottom-left, 8px in, 6px apart, and a 28px "Look closer" key with a 14px expand icon at its top-right. These are floating keys: 28px, radius 8, #0c0c0c, 13px medium white, so they read over any picture. They fade in (150ms) as they slide 4px in from their edge (200ms). On a touch screen they are always there. Look closer, or a press on the picture, grows that image to fill the stage, with Use and Vary still on it, and its key becomes a shrink icon named "Back to all", in the same corner. A press on the picture goes back too.
- The part takes each image as the app renders it, with its alt text and its number. The pictures may be as colourful as they like; nothing around them is.

Making:
- The four arrive one by one. Until its picture is ready, each square is a sunk placeholder (white 2.5%, radius 12) printed with a faint halftone screen: dots 3px across on a 7px grid at white 9%, and a wave of bigger ones (3.5px, white 34%) sweeping across it diagonally every 2.2s, each square at its own point in the wave.
- Made, the picture shows through the same 7px dot grid: the dots grow from nothing until they close up into the whole picture, 1.4s on cubic-bezier(0.55, 0, 0.3, 1). Under them a dim copy of the picture (blur 16px, saturation 0.6, scaled 1.1, at most 60% over the dark square) shows its colours first and fades as the dots close, clipped to the square. An image already made when the card appears just fades in, 560ms.
- Three other ways of making ship with it, picked by one setting: Sharpen (a soft spot of light, half the square wide, drifts, then three rough looks, each sharper), Scan (a soft band of light, brightest along its foot, scans down, then the sharp picture comes down over a blurred one, its edge feathered over 22%, with no line on it) and Glow (soft clouds turn, then the picture comes into focus out of a blur of its own colours). Halftone is the default.
- The line under the title reads "Making 4 images" under a moving band of light, and goes back to the detail once all four are there.

Use and Vary:
- Use: the image grows out of its own place in the grid until it fills the stage, 440ms on cubic-bezier(0.23, 1, 0.32, 1), and four subtle variations are made from it. Vary does the same and makes four strong ones. The corner key becomes "All 4" with a 14px chevron left, which goes back to the grid. Its number stays in its corner.
- Under the stage, a "Variations" row folds open: the label, 13.5px medium, and at its right a Subtle and Strong switch (a sunk track, radius 12, 4px inside, black 18%; keys 28px, 12.5px; a raised thumb, #343434 to #2d2d2d, slides under the chosen one in 320ms). Changing it makes the four again.
- Each view puts other keys where the last ones stood, so the second click of a double click, a held Enter and a press within 400ms of the view changing are ignored, and so is any press while the last request is still open.
- 10px down, five equal squares, 8px apart, radius 10: the image itself first, captioned "Image 2", then the four variations, each captioned "From 2" (12px soft, left-aligned, white when chosen). While they are being made, the label reads "Making variations" under the moving light, and each square waits like the grid did.
- Choosing a variation crossfades the large image to it (320ms), and its corner tag reads "From 2". Pressing the chosen variation again goes back to the image it came from; its name says so: "Back to 2".
- 16px down, two keys side by side at the same width, 40px tall, radius 12: "Download" (raised, 8% white; once the download is done its arrow turns into a check for 1.6s) and white "Use this" (#ececec, words #121212, hover #d2d2d2), both shaded a little lighter at the top.
- Use this: the keys and the variations fold away, the line under the title swaps to where it went, "Added to the open day post", and the corner key gives its place to a green "Used" pill (24px, radius 8, green #6ee7a0 at 13%) whose check draws itself. The large image keeps its "From 2".

Chosen:
- A chosen image, in the grid while pairing or in the strip, is pressed in: its picture shrinks to 0.94 (0.86 in the strip) into a well of black 30% with an inner shadow, so the card shows round it. Not a white ring: white is Use this alone.
- In its top-right corner a small check, 12px, stroke 3, 7px from the top and right edges, on a quiet 18px #0c0c0c disc with a ring of white 14% so it reads over any picture. It draws itself from the short arm through the long one, 320ms on cubic-bezier(0.32, 0.72, 0, 1). Unpicked, it fades out in 140ms.

Compare:
- Compare: the line under the title reads "Pick two to compare", the corner key becomes "Cancel", and the four images become toggle keys. A marked one is pressed in with its check; pressed again it unmarks, and its name says so: "Press again to unmark".
- The second mark opens the comparison: the two images share the square stage, the first to the left of one line, the second to the right. The line is 2px #f2f2f2 with a 32px round #0c0c0c handle carrying a 16px left-and-right chevron. Their numbers sit in the bottom corners, the first at the left, the second at the right. The detail reads "Drag the line to compare", the corner key "All 4".
- The pointer drags the line from anywhere on the stage, and it follows at once. A click or a key glides it there in 320ms. Only transforms move: each image is cut by sliding its frame, never by resizing it.
- Under it, two raised keys, "Use 1" and "Use 3". Either one takes that image as Use does.

Narrow (the card's own width, not the window's):
- Under 340px of room inside the padding, the keys on the images go to 12.5px with 9px sides and 4px apart, the strip to 6px apart, its captions to 11px.
- Under 280px, Download and Use this stand one over the other.

Keyboard and screen reader:
- Each image is named by its number and alt text; Look closer by its number: "Look closer at image 2". Escape leaves Look closer.
- The comparison is a group named "Image 1 and image 3"; its line is a slider, "Compare line", that says where it stands: "50% image 1, 50% image 3". The arrow keys move it 5%, with Shift 20%; Home and End go to the ends.
- Left, Right, Home and End move along the strip and along the switch.
- When the control under the keyboard goes (Use, Vary, Compare, Use this), focus moves to the card's head or to what took its place, never to the page.
- One status line says each change once: "4 images ready.", "Image 2, shown large.", "Making strong variations of image 2.", "4 variations of image 2 ready.", "Variation 3 from image 2 chosen.", "Pick two images to compare.", "Image 1 marked. Pick one more.", "Comparing image 1 and image 3. Move the line with the arrow keys.", "Used. Added to the open day post."

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)); the squares follow 50ms apart.
- Folds go from 0fr to 1fr on the grid row (440ms open, 320ms closed, on cubic-bezier(0.32, 0.72, 0, 1)); what leaves fades first. A press dips an image to 0.97 in 75ms and a key at once.
- With prefers-reduced-motion everything changes at once: no band of light (the words go plain soft), no growing, and the check appears whole. Names still wait 400ms for a resting mouse.

The images in the example are stand-ins painted as riso prints in SVG: two inks multiplied over tinted paper, the second a little off register, halftone dots from a small pattern, and paper grain from two small repeating patterns that never line up. Nothing on them moves, so they cost nothing after the first paint.

The rule never broken: the chosen image is always clear, and every variation says which image it came from.
