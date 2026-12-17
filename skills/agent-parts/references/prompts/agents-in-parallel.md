# Agents in parallel

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

One job split across several agents that run at the same time, drawn as a fork and a join. One gets stuck and asks in its own row, and the others keep going.

**Use when:** A lead agent hands parts of one job to several agents at once: research, checks, comparisons. A single progress line hides which part is slow, and one question should not stop the rest.

- Install, in a React 19 project: `npx shadcn@latest add https://agentsparts.com/r/agents-in-parallel.json`
- The files it adds: `components/agent-parts/parallel-agents.tsx` and `parallel-agents.css`, with the kit beside them
- Live, in every state: https://agentsparts.com/agents-in-parallel/

## What it does

- Draws the split: one point for the lead, one branch per agent off the same trunk, one point where it all comes back.
- Gives each agent a row: a mark, its share of the job, and the step in hand, lit by a band of light while it runs.
- An agent that gets stuck turns its mark into an amber ring and asks right in its own row, with two keys.
- The others never wait for it. They finish and say what they brought back.
- Opens one question at a time. Another that comes meanwhile waits in its row as “1 question”, so no key moves.
- An agent that fails says why beside a red “!”, and waits for Skip or Retry.
- Counts in the corner what needs you first, then what still runs.
- Merges nothing until every agent is back, and says how many it still waits for.
- Ends on one line with a green check: what came of it all.
- Folds the branches away once every agent is back, behind that one line. Summary opens them again.
- Keeps what an answer left out in a darker strip under the card, where it can be brought back.

## Prompt

Follow this to build the part in another stack, or in the project's own design system. Keep every state and every rule
in it; the sizes and colours are the part's own, and give way to the project's.

Build an "agents in parallel" card for an AI agent product.

A lead agent splits one job, a supplier shortlist, across four agents that run at the same time: prices, delivery times, certificates, reviews. One of them gets stuck and needs a person. The others must not wait for it, and nothing is merged until all four are back.

- One dark card, 420px wide at most, radius 20, padding 20 (14 at the foot). Head: the job in white, 15px semibold ("Supplier shortlist"), and a 24px grey pill in the corner with white words. The pill says what needs you first, then what still runs: "1 needs you", else "4 running", then "Merging", then green "Done".
- While any agent runs, and while the results are merged, the card's bottom right corner glows. A 1.5px stroke lies over the card's edge and runs 200px from the corner along each side, fading to nothing at both ends: peach #ffb47a on the right side, pink #ff8fc8 and violet #a58bff round the corner, blue #6f9bff along the foot. A soft, grainy light in the same colours comes off it, at most 70px into the card and behind the words, and swells and settles in slow waves of about 7s. It fades in over 440ms and out in 320ms. With reduced motion it stands still.
- Under the head the fork, as a drawing: a small grey point, 7px, and beside it in grey, 13px, what the lead did ("Lead agent split the brief in 4"). From under the point a trunk runs down, 1.5px, a solid dark grey. Each agent is a branch off it: the line leaves the trunk and turns a round corner (radius 8) into that agent's row.
- An agent's row is 40px: one mark, 18px, then its share of the job in white, medium weight ("Prices"), then at the right end, in grey, 13px, the step in hand ("Reading 3 price lists"). While it runs, a band of light crosses those words and the mark is a small turning arc. Back, the mark is a grey check that draws itself and the words say what it brought ("Lowest quote €18,400").
- A stuck agent: its mark becomes an amber ring with a point in it, the only amber on the card, and the row keeps no words of its own: the question under it says it. Under its row, still inside its branch, a box opens (white at 5%, radius 12, padding 12): the question in white, 13.5px ("Halden Freight's safety certificate ran out in March. Count them anyway?"), and under it two keys side by side, 36px: a quiet raised key ("Leave them out") and a white key for the agent's own pick ("Count them").
- The other agents keep running and come back while the question stands open. The trunk goes on past the open box.
- One box is open at a time. An agent that asks or fails while another box is open keeps its own closed, so nothing a person is about to press moves: at the right end of its row stands a grey key, "1 question" (a failed one keeps its reason there), with a small chevron. The pill counts it all the same. A press opens it, and it opens by itself once the one before it is answered.
- Answered: the box folds away, the mark turns into the arc again and the agent goes on ("Checking all 3"), then comes back like the others.
- An agent that fails: its mark becomes a bare red "!" (#ff8a7e), never a ×, and its words say why ("Route data timed out"). Under its row a box like the question's opens with two keys: a quiet "Skip" and a white "Retry". The pill counts it with the questions ("1 needs you") only while Skip or Retry is there to press; with no keys and nothing running it says "1 failed" in a red pill (red at 13%, words red mixed 60% with white). The join says "3 of 4 back, 1 failed". Retried, it runs again and comes back like the others. Skipped, its mark becomes a grey ring with a dash, its words say "Skipped", and the job merges without it.
- Long words: while agents run, a long name gives way first and ends in "…", down to 5em, then the step does; both keep the whole text as a hover label. Once all are back, and beside an open box, the step wraps instead: it is read to decide. An answer key never cuts its words: the keys share the row equally, a key whose words do not fit takes the room they need, and when two no longer fit side by side each takes a line of its own; words longer than the row wrap inside the key.
- What an answer leaves out is not lost. After "Leave them out", a strip opens under the card and joined to it (440ms): a shade darker than the card (#161616) and sharing its outer shape, with one grey line, 13px, "1 left out", and a small chevron at its right end. Build it as a shell with the card's corners that holds the card and, under it, the strip. Pressed, the strip opens to who is out and why ("Halden Freight" in white, "Safety certificate ran out in March" in grey under it) with a small raised key at the right, 28px: "Bring back". Brought back, the strip folds away, the job is open again and that agent checks the one it had left out ("Checking all 3").
- At the foot of the trunk the join: a hollow grey point and, in grey, how many are still out ("Waiting for 2 of 4"). With all four back the point becomes a turning arc and the words "Merging 4 results" with the band of light. Then a green check that draws itself and one white line: "Shortlist of 3 suppliers ready".
- With all four back the fork and its branches fold away (320ms, half a second after the last check, so it is seen): the card is its head and that one line. The line is now a key, as wide as the card: at its right end a faint "Summary", 12.5px, with a small chevron. A press opens the branches again, with what each agent brought, and turns the chevron over; a second press folds them away. Under the pointer "Summary" turns white and the chevron moves 1.5px the way it points.
- Keyboard: while agents are out, Tab reaches the keys of an open question or of a failed agent and, once something was left out, the strip and its key. When the key that holds the keyboard folds away or goes, the keyboard goes to the pill, unless the person has moved out of the card; a Space on the pill right after does not scroll the page. Skip and Retry are described by their agent's row ("Delivery times, Route data timed out"). The second click of a double-click, a held Enter or Space, and any press within 400ms of the last one are ignored, so a key that has just changed what it does is never pressed twice. Once merged, Tab reaches the result line, and the strip and its key when something was left out; what is folded away is never reached. Each mark also has its word for a screen reader ("Running", "Done", "Has a question", "Failed", "Skipped"). A screen reader hears the question when it is asked ("Certificates asks: ..."), a failure when it happens ("Delivery times failed: Route data timed out") and the last line when it is done, each once: another question or failure coming or going does not repeat it.
- On a card under 340px the step goes on a line under the agent's name, the two keys stand one over the other, and the result line keeps only its chevron ("Summary" stays for a screen reader). A line that wraps keeps the same 8px of air over and under it as a line that does not.

Motion:
- The card rises 6px and fades in (440ms, cubic-bezier(0.23, 1, 0.32, 1)). The rows follow 36ms apart.
- New words in a row, the pill and the join rise 5px and fade in (320ms). A check draws in 320ms.
- The question's box opens on a drawer curve (cubic-bezier(0.32, 0.72, 0, 1), 440ms) and closes in 320ms while its content fades in 140ms.
- Hover tints only on devices that hover. With prefers-reduced-motion everything changes at once.

Never stop the other agents for one question, and never merge before every agent is back.
