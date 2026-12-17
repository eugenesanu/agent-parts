---
name: agent-parts
description: Design, build and audit the screens where a person works with an AI agent. Covers approval and confirmation prompts, permission dialogs, undo, clarifying questions, tool-call and progress displays, streamed and failed answers, sources and confidence marks, voice agents, handoffs to a person, and autonomy or spend settings. Use this skill whenever you build or change any interface in which an agent asks, acts, fails or answers, even when the user only says "add a confirm step", "show what the agent is doing" or "let users approve this". Also use it whenever the user asks to review, audit or improve an agent's UX or its human-in-the-loop flow. It decides whether the agent should ask at all, picks the right part from Agent Parts (agentsparts.com, free and MIT), installs it or builds it in the project's own stack, and audits an existing agent UI against a checklist.
---

# Agent Parts

Agent Parts is a free library of finished interface parts for AI agent products. Each part is one moment between a
person and an agent: the agent asks a question, shows what it is doing, waits for a yes, fails, or hands back an answer.
This skill carries the list of parts, the full description of each one, and the rules they all keep.

It has two jobs:

- **Build.** The user is making or changing an agent screen. Work out what the moment needs, pick the part, put it in.
- **Audit.** The user wants an agent UI they already have reviewed. Read `references/audit.md` and follow it.

## The idea behind every part

People approve almost everything an agent asks, and they rarely read it first. The article this library grew from
collects the numbers: people accepted 97% of an agent's permission prompts, and caught a clearly dangerous command 13.6%
of the time. The more often an agent asks, the less each question is read.

So a person's attention is a budget, and every prompt spends some of it. Three things follow:

1. **Ask less.** Small actions run on their own. Ask once, where a mistake costs a lot and cannot be taken back.
2. **Make the ask quick to read and easy to answer.** Put what will change in the headline, the proof beside the claim,
   a mark on the one doubtful value, and give yes and no the same weight.
3. **Make the rest visible and undoable.** Act, say what was done, offer a way back, keep a list.

The usual instinct, when an agent should be "safe", is to add a confirmation dialog. Most of the time that makes it less
safe, because one more dialog teaches people to press yes. Before you add a prompt, check whether the moment needs one.

The article: https://eugenesanu.com/writing/human-in-the-loop-patterns/

## Build

### 1. Name the moment

Before you pick anything, answer four questions about what the agent does on this screen:

- What can go wrong here, and what does it cost?
- Can it be taken back, and for how long? Inside the product, usually yes. Money, a sent message, or anything that has
  left the product, usually no.
- Is it one thing or a batch?
- Whose decision is it: the agent's, this person's, or a named other person's?

Cost decides first, then whether there is a way back. A cheap action runs on its own, even as a batch and even when it
cannot be recalled: say what was done. Only an action that is both costly and hard to undo stops and waits.

Then find the row that fits. The slugs name parts in `references/parts.md`.

| The moment | What the screen does | Start with |
| --- | --- | --- |
| A small action that is easy to reverse | Runs on its own, says what was done, offers undo for a stated time | `undo-window`, `what-changed` |
| A costly action that is hard to undo | Stops and waits for a person. Only these stop | `risk-tiered-approval` |
| An approval that shows a command, an id or raw data | Says what will change, with the real numbers, in the headline | `dry-run-preview` |
| One costly action repeated over many records | Tries a few first, and shows how much the person looked at | `sample-before-scale`, `review-coverage` |
| A request that can mean two things | Asks one question, with two or three options that can be told apart | `clarifying-question` |
| The agent needs several details to go on | Asks for them together, once | `form-in-chat` |
| An answer somebody will act on | Links each claim to its source, and shows the working behind a number | `source-linked-claims`, `show-the-math` |
| Output that is mostly right and gets checked | Marks the exact doubtful value and says why, in words | `low-confidence-highlight`, `fill-from-a-file` |
| A big call the person should make themselves | Takes their answer first, then shows the agent's | `decide-first` |
| Something goes out under the person's name | Shows all of it before it leaves | `draft-to-send`, `order-summary` |
| Text leaves the product for another service | Masks names and numbers unless the person says otherwise | `masked-before-sending` |
| Something that cannot wait for the next review | Holds it, says why, and pages the next person | `critical-alert` |
| Work that takes minutes, or goes on while people are away | Shows progress, then a summary of what changed | `long-run-progress`, `while-you-were-away` |
| A step or an answer fails | Says what failed, what was kept, and what to do next | `failed-step`, `failed-answer`, `stop-to-a-safe-state` |
| A step the agent may not take alone | Hands it to a named person, with what they need to decide | `agent-handoff`, `hand-over`, `take-the-wheel` |
| How much the agent may do by itself | Lets the person set it, per tool and per risk | `autonomy-dial`, `tool-permissions`, `spend-limit` |
| A spoken request that changes something | Checks what was heard, and reads the action back before it runs | `heard-it-right`, `read-back-before-acting` |

If the user asked for a confirmation and the action is easy to reverse, say in a line or two why an undo fits better and
offer it. If they still want the prompt, build the prompt well. It is their product.

### 2. Pick the part

Read `references/parts.md`. It lists every part on its shelf with the moment it is for. Choose one part that fits the
moment over a mix of several. If the project already has a `components/agent-parts` folder, look there first and reuse
what is installed.

When no part fits, build the screen from the rules below and say that you did.

### 3. Put it in

Look at the project before you choose how.

**A React 19 project with a dark surface: install the part.**

```bash
npx shadcn@latest add https://agentsparts.com/r/<slug>.json
```

The line only copies files, so the project needs neither shadcn nor Tailwind. It writes the part's React file and CSS
file into `components/agent-parts` (inside `src` when the project has one), with three shared files beside them:
`kit.css`, `ui.tsx` and `icons.tsx`. It installs `lucide-react` when the part draws line icons. It runs without
questions in a project that has a `package.json`. A second part says it skipped those three shared files. That is
right: leave them as they are.

In a Next.js Pages Router project a part does not build as it comes, because Next takes global CSS only in
`pages/_app.tsx` (`src/pages/_app.tsx` when the project has a `src` folder). Delete the two CSS import lines at the top
of each part file, then import those files in `_app.tsx` by their full path: `kit.css` first, then the CSS file beside
each part. Installing a part again puts the two lines back.

A part fills the width of what holds it. A holder that only fits its content, such as a chat bubble or a toast with no
width of its own, gives most parts nothing to fill, and they shrink to 40px or less, some to nothing. Give that holder
a width.

The parts work in Chrome 117, Safari 16.4 and Firefox 128, or newer.

**Anything else: build it from the part's description.** That means React 18 or older, Vue, Svelte, plain HTML, a
native app, a light theme, or a product with its own design system. Read `references/prompts/<slug>.md` and build the
part in the project's stack, with the project's own components and tokens. Keep every state and every rule in the
description. The sizes and colours in it are the part's own, and give way to the project's.

The parts are dark only. On a light page many of their words cannot be read, so in a light product build from the
description instead of installing.

**Then wire it up.**

- A part does not call a model. It draws what you pass in as props. The props are listed at the top of its React file,
  so read that file after the install.
- The project holds the part's state. A part takes a `state` prop and reports what the person did through its
  handlers. Moving it from one state to the next, such as draft to sending to done, is the project's code. The states
  are a type at the top of the file.
- The file and the export are not always named like the part. Failed step installs as `run-steps.tsx` and exports
  `RunSteps`. The top of `references/prompts/<slug>.md` names the file, and the file names its exports. When you
  install, that top is all you need: the long description under "Prompt" is for building by hand.
- A handler that does real work, such as `onApprove`, `onSend` or `onUndo`, should return its promise. The part holds
  its button until the promise settles, so nothing is sent twice.
- Check every control the part draws against what the product can really do. A part may offer more than the product
  can back: an Undo after sending, a Redo, buttons that rewrite a draft. A control with nothing behind it breaks rule 8.
  Leave its handler out, pass an empty list, or skip that state. If a sent email cannot be recalled, go from sending
  straight to done.
- Every label comes from the `words` prop: translate or change one there, without touching the file. A few, such as a
  title, are also props of their own: given, the prop wins, and without it the part takes the label from `words`. Read
  the defaults, and make sure each says something true about this action.
- The kit's `ui.tsx` exports `usePress` and `holdOnce`, the guard behind rule 5. Use them on the project's own
  buttons that start the agent's work, too.
- A part's accent colours are variables at the top of its CSS file.
- A part expects the usual CSS reset: border-box sizing, no default margins, buttons that take the page's font.
- The files belong to the project now, so change anything. Running the line again with `--overwrite` brings a newer
  version. It replaces those changes, in the part's files and in the three shared files every part uses. End the line
  with `--diff` instead to see what would change first: that writes nothing, and works in a project that has a
  `components.json`. Skip it in a project without one: it stops at a shadcn setup question.

Run the project's type check or build afterwards. If you can open the screen, press through every state.

### 4. Keep the rules when you change or combine parts

A part keeps the rules below by itself. A screen you compose, restyle or rebuild from a description keeps them only if
you carry them over.

## Rules every agent screen keeps

Each rule has its reason, because the reason tells you what to do in a case the rule does not name. The parts' own text
calls a button a key.

1. **Small actions run on their own. Only the risky one stops and waits.** A prompt on everything is read on nothing.
2. **Approve and Decline are the same size and colour.** A layout that favours yes gets yes. Let a no carry a reason
   back to the agent, so it can try another way.
3. **One colour means "this waits for a person".** The parts use amber. Used for anything else, it stops meaning it.
4. **A button is never greyed out.** Once its work starts it becomes the next thing the person can do, such as Stop. A
   dead button says nothing about what is happening or when it ends.
5. **One press, one answer.** Ignore the second click of a double click, a held Enter, a press just after the buttons
   changed, and a press while the request is still open. Otherwise a refund goes out twice.
6. **Nothing moves by itself.** What a person is about to press stays where it is. Hold the room a card will need from
   the start, and open new things below the buttons, never above them. A button that jumps gets the wrong press.
7. **Text a person approves wraps and is never cut.** They answer for all of it, so they must be able to read all of it.
8. **Never say done before it is done, and never leave a control that no longer works.** An Undo that stays after its
   window has closed is a promise the product cannot keep.
9. **Say doubt in words, at the exact spot.** "I'm not sure about this digit, the scan is smudged" beats "87%". A
   person can act on a reason and cannot act on a number.
10. **A card says each fact once.** Said twice, it reads as two facts, and the card takes longer to check.
11. **Everything works with a keyboard and a screen reader, and stands still under reduced motion.** Announce a change
    of state once. Never let colour be the only sign of a state.
12. **A text field respects the person typing.** Enter does not send while an input method is still composing a word,
    or Japanese, Chinese and Korean messages leave half written. On a touch screen the text is 16px, or an iPhone zooms
    the page.

## Audit

When the user asks you to review, audit or improve an agent UI they already have, read `references/audit.md`. It gives
the order of work, the checks with the part that fixes each one, and the format of the report. Report first. Change
code only when the user asks for the fixes.

## Reference files

- `references/parts.md`: every part, by shelf, with the moment it is for. Read it to pick a part.
- `references/prompts/<slug>.md`: one part in full. What it does, its install line, its file, and the description that
  builds it in any stack. Read only the ones you need.
- `references/audit.md`: how to audit an agent UI, and how to report it.
