# Auditing an agent's interface

An audit answers one question: when this agent asks, acts, fails or answers, can the person in front of it catch a
mistake before it costs them? Work in this order, and report before you change anything.

## Contents

1. Find where the agent meets the person
2. Sort what the agent does
3. Run the checks
4. Judge how bad each finding is
5. Write the report

## 1. Find where the agent meets the person

Read the code for the four moments. Open the running product too, if you can.

- **It acts.** The agent's tools and what each one changes: sends, deletes, pays, writes, shares. Tool definitions,
  server actions and API routes show this better than the screens do.
- **It asks.** Confirmation dialogs, approval cards, permission prompts, questions back to the person.
- **It fails.** Error states, timeouts, cut-off answers, steps that stop halfway.
- **It answers.** The chat or result view, streaming, sources, numbers, files and drafts it hands back.

Also find the settings that say how much the agent may do alone, and any log of what it did.

If the product records approvals, the share of prompts that get a yes is the best single number you can have. Close to
all of them means the prompts are not being read, and the first group of checks matters most. Ask for it before you
write, when the user is there to answer. When you cannot get it, say so in the verdict and put it first under "Not
checked", with where the number could come from.

Note the stack once, too: a React 19 project with a dark surface can install the parts, and anything else builds them
from their descriptions. The report's fixes should say which.

## 2. Sort what the agent does

List every action the agent can take, then place each one. This table is the centre of the audit, and most findings
fall out of it.

| What the action is like | Where it belongs |
| --- | --- |
| Cheap to get wrong, whether or not it can be undone | Runs alone, and leaves a line in a list of what was done |
| Costly, but it can be taken back for a while | Runs, says so, and offers undo until a stated moment |
| Costly and hard to undo: money out, data deleted, something shared outside | Stops and waits for a person |
| Costly, hard to undo, and someone has to answer for it | Stops and waits for a named person |

Cost decides first, then whether there is a way back. A receipt sent by email cannot be recalled, but a wrong one costs
little, so it runs and leaves a line. A refund costs money and cannot be recalled, so it stops.

An action in a stricter row than it needs wears people out. An action in a looser row than it needs is how a real loss
happens. Report both.

## 3. Run the checks

Each check names what to look for, and many name the part that fixes it. A check with no part is fixed in the product's
own code: describe the fix and name no part. A check that does not apply to this product is left out of the report.

You do not need `parts.md` for an audit. Before you say what a part does, read its `prompts/<slug>.md`, so the report
promises only what the part really does.

### A. Does it ask at the right moments?

- **A1. It asks too often.** Cheap or reversible actions go through a confirmation. Fix: let them run, with
  `undo-window` or a line in `what-changed`.
- **A2. It does not ask where it must.** A costly action that cannot be taken back can run with nobody looking. Fix:
  `risk-tiered-approval`, `order-summary` for money, `draft-to-send` for messages, `read-back-before-acting` for voice.
- **A3. Every prompt looks the same.** A tag and a refund get the same dialog, so neither is read. Fix: sort actions by
  risk, as in `risk-tiered-approval`.
- **A4. It asks open questions, or several in a row.** Fix: `clarifying-question` for one choice, `form-in-chat` for
  several details at once.
- **A5. Requests are scattered and belong to nobody.** Fix: `approval-inbox`, and `named-reviewer` where one person
  must answer for the result.

### B. Can the person answer well?

- **B1. The prompt shows a command, an id or raw data.** It is correct and tells most people nothing. Fix:
  `dry-run-preview`, with what will change in the headline.
- **B2. Yes and no are not equal.** Approve is the bright button, holds the focus, or Decline sits in a menu.
- **B3. The thing being approved is cut, or scrolls out of view.** Fix: `draft-to-send`, `code-change`.
- **B4. A batch is approved in one press, with no sign of what was opened.** Fix: `review-coverage`,
  `sample-before-scale`.
- **B5. A choice that cannot be taken back takes the same single press as one that can.** Fix: the held button in
  `critical-alert`.
- **B6. A no carries no reason,** so the agent tries the same thing again.
- **B7. The buttons move while content loads or streams above them.**

### C. What happens after it acts?

- **C1. There is no way back where one is possible.** Fix: `undo-window`.
- **C2. Undo does not say when it ends, or stays on screen after it has stopped working.**
- **C3. Nothing records what the agent changed.** Fix: `what-changed`, `files-edited`, `while-you-were-away`.
- **C4. It says done before it is done.** Success is shown before the request that can fail has answered.
- **C5. The same action can go out twice, or the next one goes out unread.** A double click or a held Enter fires the
  handler again, or the button stays live while the request is open. Or the next request appears under the same button,
  which still has the focus, so a held key or a quick second press approves something nobody has seen.
- **C6. A greyed-out button stands in for progress,** with no way to stop.

### D. Can the person see what it is doing?

- **D1. It works in silence.** Nothing shows for more than a second or two while it thinks or calls tools. Fix:
  `thinking-line`, `plan-that-ticks-off`, `long-run-progress`.
- **D2. Tool calls show as function names and arguments.** Fix: `tool-call`, which says what it touched in plain words.
- **D3. It cannot be stopped, or a stop can leave something half changed.** Fix: `stop-to-a-safe-state`.
- **D4. A failure says only that something went wrong.** Not what failed, what was kept, or what to do next. Fix:
  `failed-step`, `failed-answer`.
- **D5. One question or one failure stops everything else.** Fix: `agents-in-parallel`.

### E. Can the person check the answer?

- **E1. Claims with numbers or names have no source.** Fix: `source-linked-claims`, `found-for-you`.
- **E2. Doubt is a bare percentage, or is not shown at all.** Fix: `low-confidence-highlight`, `fill-from-a-file`,
  `read-a-receipt`.
- **E3. A worked-out number comes without its working.** Fix: `show-the-math`.
- **E4. A paragraph of reasons stands where the evidence should be.** Fix: `evidence-beside-verdict`,
  `checklist-review`.
- **E5. Nothing says what was not checked.**

### F. Who is in control?

- **F1. Nobody can set how much the agent does alone.** Fix: `autonomy-dial`, or `autonomy-rail` in a narrow panel.
- **F2. Tools are all allowed or all blocked.** Fix: `tool-permissions`.
- **F3. A spend or usage limit shows only once it is hit.** Fix: `spend-limit`.
- **F4. There is no way to take over, or to reach a person.** Fix: `take-the-wheel`, `hand-over`, `agent-handoff`,
  `listen-in-and-take-over` for calls.
- **F5. The agent keeps facts about a person that they never saw.** Fix: `memory-notice`.
- **F6. Text goes to another service with names and numbers in it.** Fix: `masked-before-sending`.
- **F7. One correction quietly becomes a rule.** Fix: `teach-a-rule`.

### G. Details that change the outcome

- **G1. Keyboard.** Every action can be reached, and the focus goes somewhere sensible when a control leaves.
- **G2. Screen reader.** A change of state is announced once, marks have words, and colour is never the only sign.
- **G3. Motion.** The screen stands still when the person asks for reduced motion.
- **G4. Enter sends while an input method is still composing a word.**
- **G5. A text field is under 16px on a touch screen,** so an iPhone zooms the page.
- **G6. The colour that means "waits for you" is also used as decoration.**
- **G7. A card says the same fact twice.**

## 4. Judge how bad each finding is

Judge a finding by what a person can lose through it, not by its letter. The same check can be critical on a refund and
minor on a label.

- **Critical.** A person can lose money or data, or send something they did not mean, because the screen let it through
  or told them something untrue about it. Often A2, or B1, C4 or C5 on an action that cannot be undone.
- **Major.** A check exists, but it will not be read or cannot be answered well. Or the person cannot see or take back
  what the agent did.
- **Minor.** The outcome is right and the screen is harder to use than it should be.

Say what you saw. Give a file and a line for each finding, or the screen it is on. Judge what the code makes plain. What
only shows once the screen runs, or lives in code you were not given, goes under "Not checked" with what to look at. A
finding you guessed at costs the reader more than one you left out.

## 5. Write the report

Use this shape. Order the findings by severity, merge the ones with one cause or one fix, and stop at about ten.

```markdown
# Agent UI audit: <product or screen>

## Verdict

Two or three sentences: what already works, the biggest risk, and the first thing to fix.

## What the agent does

| Action | Cost if wrong | Can be undone | Today | Should be |
| --- | --- | --- | --- | --- |
| Send refund | Money leaves | No | One-tap confirm | Stops and waits, with the amount and the reason shown |

## Findings

### 1. <The finding, in plain words>

- **Severity:** Critical (A2)
- **Where:** `src/chat/refund-tool.ts:42`
- **What happens:** …
- **Why it matters:** …
- **Fix:** … Part: `risk-tiered-approval` (leave the part out when the check names none)

## What already works

## Not checked
```

After the report, offer to make the fixes, starting with the critical ones, and say whether the parts would be installed
or built from their descriptions. The offer belongs in your reply, not in the report. Do not change code during an audit
unless the user asked for fixes.
