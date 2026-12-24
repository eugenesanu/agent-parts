// The words on each part's own page. They stay out of parts.tsx, which every page with a part on it loads, so a page
// carries only its own part's words, and the Parts page carries them all for its search.

export interface PartCopy {
  blurb: string;
  /** A word from the author, under the description on the part's own page only. */
  note?: string;
  /** On the Install tab, for a page whose component draws something else until a prop says so. */
  setup?: { line: string; does: string };
  useWhen: string;
  does: string[];
}

export const PART_COPY: Record<string, PartCopy> = {
  'critical-alert': {
    blurb:
      'The agent stopped something that cannot wait. The card says what it held and why, pages the next person if nobody answers, and makes the way out that cannot be taken back a key you hold down.',
    useWhen:
      'An agent finds something that cannot wait for the next review: money about to leave, data about to be shared, a run going wrong. A person has to decide now, and the alert must not sit unread.',
    does: [
      'Says in the title what the agent already did to make it safe (“Payment held”), so nobody decides in a rush.',
      'Gives the reasons as two or three short facts, the strongest first. Nothing else is on the card.',
      'Keeps a red mark that sends out a slow ring, and a fine red edge, only while nobody has it. Red means one thing here.',
      'Counts down to the next person, over a fine line that drains as the time runs: “I page Dana Whitlock in 0:11”. The clock does not stop for a pointer resting on the card.',
      'One key, “I’m on it”, stops the paging: the red light goes and the clock folds away.',
      'Then the two ways out take its place. The one that can be taken back is a white key, one press. The one that cannot is held down for a second while it fills with red; let go early and it drains.',
      'Once decided the card goes quiet: a green check, what was decided, who decided and when.',
      'A keyboard holds the key with Space or Enter. A screen reader, which cannot hold a key, presses twice.',
    ],
  },
  'read-a-receipt': {
    blurb:
      'Drop a photo of a receipt and the agent squares it, reads it and fills the expense. Each value lights its words on the photo, with a lens to read them, and what the print left unclear waits for you.',
    useWhen:
      'An agent fills a form from a photo: a receipt for an expense, a meter, a label, a handwritten note. A person signs it off before it is used.',
    does: [
      'Takes a photo dropped anywhere on the card, or chosen. Held over the card, the place to drop it lights up.',
      'Shows the photo as it was taken, a little turned. Four white corners close in on the receipt’s edges, and it turns straight.',
      'Scans it first: a fine line sweeps down the paper, top to bottom, while every field holds a soft bar that says a value is on its way.',
      'Then the values land, top to bottom, one after the other: each is typed into its field as its words on the photo get four corners.',
      'Every value keeps a dotted line under its words. Point at a field and the photo goes dark round its words, with a lens that shows them larger; point at words and their field lights. The lens glides from one field to the next.',
      'A value it could not read for sure says why and offers its readings as keys (“28 Nov 2026”, “23 Nov 2026”). A guess, like the category, says what it is based on, with one key: “Looks right”.',
      'A field the receipt does not have stays empty, with a dashed edge and what to add: “Who was it with, and why?”.',
      'The main key counts what is left (“See the 3 left”) and goes to the next one with each press. When nothing is left it sends.',
      'Added, the card folds into one row, “Expense added €37.80”. A press opens the photo and the fields again.',
      'Takes any photo: an img cut to the receipt, with the boxes an OCR service hands back, as shares of the photo.',
      'On a narrow card the photo stands over the form.',
    ],
  },
  'fill-from-a-file': {
    blurb:
      'Drop a file on a form and the agent fills it in. Every value points at the words it came from, and what it could not find or is unsure of waits for you.',
    useWhen:
      'An agent fills a form from a document someone already has: an invoice, a quote, an ID, a payslip. A person signs it off before it is used.',
    does: [
      'Takes a file dropped anywhere on the card, or chosen. Held over the card, the place to drop it lights up.',
      'Shows the file beside the form while the agent reads it. A fine line goes down the page, and each value is typed into its field as the line passes the words it came from.',
      'Every value keeps a dotted line under its words on the page. Point at a field and its words are painted, in white on a dark mark; point at words and their field lights. A press on the words goes to the field.',
      'A value to check gets an amber edge and says why under it, with one key: “Looks right”. The line then says you checked it, in the same room, and a press on its mark puts the check back.',
      'A field the file does not have stays empty, with a dashed edge and one line: “Not in the file. Add it yourself.”',
      'A mark beside each label says where the value came from, not by colour alone: a ring for the file, an amber ring with a point to check, a dashed ring for not found, a filled dot for you.',
      'The main key counts what is left (“See the 2 left”) and goes to the next one with each press. When nothing is left it sends.',
      'Added, the card folds into one row that names the supplier. A press opens the file and the form again.',
      'The page takes any real text: your own markup, or the text layer of a PDF renderer. A value finds its words by quoting them.',
      'On a narrow card the file stands over the form, as a strip that scrolls to the words.',
    ],
  },
  'show-the-math': {
    blurb:
      'A figure the agent worked out, with the working under it and what it ruled out folded away. Count a line back in and the figure rolls.',
    useWhen: 'An agent works out a number someone will pay, charge or sign: a fee, an invoice, a refund, a quote.',
    does: [
      'Shows the figure big, and under it every line that adds up to it: what it is, what it adds, how it was worked out, and the rule it comes from.',
      'Keeps what the agent ruled out folded away at the foot, each with why in one line. A wrong figure hides in what was left out more often than in what was counted.',
      'A line opens on its rule, quoted in the type of the document it comes from, and one key: “Leave it out”, or “Count it”.',
      'A line that moves folds out of one list and into the other, and only the digits of the figure that change roll.',
      'Once a person has changed the working, one quiet line says what the agent’s figure was, with a way back to it.',
      'Lines a person moved say so: “Added by you”, “Left out by you”.',
    ],
  },
  'review-coverage': {
    blurb:
      'A batch the agent prepared, with a bar of what you actually opened. Flagged ones first, then a spot check, then approve.',
    useWhen: 'An agent prepares many small actions at once, and a person approves them in one press.',
    does: [
      'Draws the batch as one slim bar, a cell for each item. A cell fills in white once you have opened it, so the bar shows what you looked at, not what the agent did.',
      'Says it once, under the bar: “You opened 4 of 28”.',
      'Flagged items are amber and have no call yet. The main key opens them first (“See the 2 flagged”) and turns into “Pay 27” once each has a call.',
      'Pay or hold sits on a small switch in the open row. Held, the row’s dot and cell turn red and its amount is struck through.',
      'A quiet key opens three at random from the ones nobody opened: a cheap check, not a read of all 28.',
      'The success line keeps the coverage with the decision: “You opened 9 of 28, 3 of them at random.”',
      'A cell names its item under the pointer, and a press opens that row.',
    ],
  },
  'evidence-beside-verdict': {
    blurb:
      'The agent’s verdicts on one side, the document on the other. Pick a rule and the page glides to the words it rests on.',
    useWhen: 'An agent checks a long document against rules, and a person signs off on what it found.',
    does: [
      'Lists the rules on the left, each with the agent’s verdict as a ring and the clause it rests on in small type.',
      'A pick glides the document to that clause and paints the exact words in the colour of the verdict, the way a highlighter goes over a line.',
      'Opens a note right under those words: why, and the four verdicts to change it to. You disagree where you read.',
      'When the agent looked for something and did not find it, a dashed edge goes round everything it read, so “not found” has a place too.',
      'A rule that rests on nothing in the document says so in the bar, and the pages step back.',
      'Every word a rule rests on keeps a faint dotted line, so the page shows where the agent read. A click on the words picks their rule.',
      'A bar at the foot of the pages says the page in view and walks the rules. So do the arrow keys; 1 to 4 give the verdict.',
      'Sent, the card folds into one row, “Review sent 2 flagged”. A press opens the rules and the pages again.',
      'On a narrow card the document goes, and the row opens on the clause, quoted.',
    ],
  },
  'document-annotations': {
    blurb:
      'The agent’s notes stand in the margin, level with the words they are about. Select any words to add your own, or to ask about them.',
    useWhen:
      'An agent reads a contract, a report or any long document for someone, and that person wants to answer on the page, not in a chat beside it.',
    does: [
      'Shows how far the agent has read: a line grows down the edge of the pages. Nothing is dimmed, so every word stays readable.',
      'A note lands as the agent passes its words. The words turn white on a solid dark mark, painted like a highlighter goes over a line, and the note stands in the margin, level with them.',
      'At rest a note is one quiet line. Open, it is a card with why, and the notes round it give way. A ring is the agent’s, a filled dot is yours, an amber ring with a point in it is the one to read first.',
      'Note and words light each other up under the pointer. A press on either opens the note.',
      'Select any words and two keys appear over them: “Add note” and “Ask”. The note is written in the margin, beside the words, not in a box over the page. Pick other words half-way and the text comes along.',
      'The same without a pointer: with the keyboard on the pages, Up and Down pick a paragraph and Enter goes to the two keys. The keyboard always lands somewhere: the new note, the pages, or Undo.',
      'Checked for contrast: white words on a mark stand at 7 to 1 or more, and the quietest text at 4.5 to 1.',
      'A question stays where it was asked. The agent’s answer is typed under it, next to the clause it is about.',
      'Under the pages, where it covers none of them: the page in view and two arrows that walk the notes. A removed note can be put back from there for six seconds.',
      'The pages take any real text: your own markup or the text layer of a PDF renderer. A note finds its words by quoting them.',
      'On a narrow card the margin goes, and the open note stands over the foot of the pages.',
    ],
  },
  'run-timeline': {
    blurb:
      'A run laid out along time. Every step is a bar on its own lane, so you see where the time went and what waited for a person.',
    useWhen: 'A run is over, stuck or failed, and somebody asks what took so long.',
    does: [
      'Gives each step its own slim lane, as long as the whole run. The step is the part of it that is lit.',
      'Puts one axis over the lanes, with round marks: every minute, not every 47 seconds. On a narrow card it shows fewer, so none touch.',
      'Draws waiting for a person in striped amber, the one accent. The line under the title is its key, with the total when the run waited more than once.',
      'Shows a try that failed as a short red bar, with the retry right after it on the same lane.',
      'Ends a run as Done, Failed or Stopped. What never started keeps its empty lane.',
      'While it runs, a fine line marks now. The step in hand grows with the clock.',
      'A line follows the pointer across every lane and reads the moment it stands on.',
      'A row opens to what happened, in a sentence or two, with the tool’s name in small type.',
    ],
  },
  'chart-answer': {
    blurb:
      'A question about numbers, answered with a chart. It lights the bars the answer is about and says how they were counted.',
    useWhen: 'People ask the agent about numbers, and will act on what the chart seems to say.',
    does: [
      'Says the finding in words first. The chart is the proof under it, not the answer.',
      'Lights the bars the answer is about and leaves the rest dim, so the eye lands where the words point.',
      'Marks the one thing that happened, as a fine dotted line with a few words: “Sizing guide live”.',
      'Reads one figure in one place: the total at rest, and the bar under the pointer while you move across.',
      'Starts the scale at zero and draws a week that is still running striped, so nothing looks like a drop that is not one.',
      'Turns into a table of the same numbers in the same room, so the card does not jump.',
      'Opens to how it was counted: what was counted, how it was grouped, what was left out, how many rows.',
      'The chart is one stop for the Tab key. The arrow keys walk the bars.',
    ],
  },
  'suggestion-chips': {
    blurb:
      'A few things to ask, as chips over the box. A press writes the prompt into the box and leaves the sending to you.',
    useWhen: 'People open the chat and do not know what to ask, or what to ask next.',
    does: [
      'Shows a few chips over the box: a few words each, with a small icon to tell them apart.',
      'On a press the chip drops onto the box’s border and melts into it like a drop, then the full prompt appears, with the caret at its end. It never sends for you.',
      'Steps aside. The chips fold away while there is text in the box and while the agent works, and come back for an empty box.',
      'Offers follow-ups after an answer in the same place, so the next question is one press away.',
      'Comes in one chip after the other, and answers a press at once.',
      'Is one stop for the Tab key. The arrow keys move between the chips.',
      'On a phone or a narrow card the chips stay one row that scrolls sideways, with a soft edge where there are more.',
    ],
  },
  'long-run-progress': {
    blurb:
      'A job that takes minutes, not seconds. One card says what it is doing, how far it is and how long still, and that it is safe to leave.',
    useWhen: 'An agent runs a job long enough that people will switch to something else while it works.',
    does: [
      'Names the phase in hand in one line, with a soft band of light across the words while it works.',
      'Draws the run as one slim bar cut into its phases, each as wide as its share of the time.',
      'Says under the bar where the phase stands and how long still: “31 of 86 articles”, “About 4 min left”.',
      'Opens right under that line to every phase: done with its time, in hand, still to come.',
      'Says it keeps going if you close it, on a strip that hangs under the card. One key asks to be told at the end, and stays down once pressed.',
      'Is honest when it slows down: the bar breathes and the estimate gives way to “Slower than usual”, the one amber on the card.',
      'Ends on what there is now, how long it took under the green “Done”, and one lit key to the result. The bar is gone: a finished run needs none.',
    ],
  },
  'wait-with-a-limit': {
    blurb:
      'What the agent is doing in one line, and its steps under it. When a step waits for something slow, it says for how long, and goes on without it when the time is up.',
    useWhen:
      'A step waits for things the agent does not control: checks, quotes, other agents. One of them is slow, and people cannot tell a wait from a stall.',
    does: [
      'Says what the agent is doing in one line, in its own words.',
      'Gives each step an icon on a small tile. A light runs round the tile of the one in hand, and a check takes the icon’s place when it is done.',
      'Counts what is back and says how long it will wait: “8 of 9 back, 3 min left”.',
      'Draws the wait as the line down to the next step. It fills as the time runs, and when it is full the agent goes on.',
      'Offers one key, Skip, to go on now without what is still out.',
      'Says what it left out, “1 left out”, a step brighter than the rest, and offers Try again. The steps after it go on meanwhile.',
      'Opens to everything it waits for: the slow one first, then what found something, then what is fine. A press on “2 issues” says which.',
      'Says less on a small phone: one thing on each line, and the rest a press away.',
      'Keeps the end of a long plan behind one line, “4 more steps”, which opens when the work gets there.',
    ],
  },
  'answer-actions': {
    blurb:
      'The few things to do with an answer, in one quiet row under it. Each button says what it did, right where you pressed.',
    useWhen: 'People copy answers, ask for another try, or tell you an answer was bad.',
    does: [
      'Keeps to four buttons: copy, try again, thumbs up, thumbs down. They show once the answer is whole.',
      'Names each button in a small label. The first one waits a moment; move to the next button and the label glides there at once.',
      'Answers a press in place. Copy swaps its icon for a green check for a moment, and nothing in the row moves.',
      'Fills the thumb you gave. A second press takes it back.',
      'After a thumbs down it asks why right under the row, not in a pop-up. One press on a reason sends it.',
      'Lets you type your own reason, or close the question and leave it at the thumb.',
      'Keeps every try. After “Try again” a small pager shows “2 of 2” and steps back to the earlier answer.',
      'On a touch screen the buttons get more room to be hit.',
    ],
  },
  'streamed-answer': {
    blurb:
      'The answer as it arrives: at an even pace, never half-formatted, and the page follows only while you are at the end.',
    useWhen: 'An answer takes more than a second or two to arrive, and people start to read before it is done.',
    does: [
      'Evens out the pace. The network delivers in bursts and gaps. The words come at a steady rate, each one fading in.',
      'Shows whole words only, with bold, lists and code already formatted. No stray asterisks, no half-built list.',
      'Follows the text only while you are at the end. Scroll up to read, and the page stays where you put it.',
      'Offers “Jump to latest” once you are away from the end.',
      'Stopped or cut off, it keeps what arrived and offers one way on: “Continue” or “Try again”.',
      'Is read out by a screen reader once, when the answer is complete, not word by word.',
    ],
  },
  'tool-call': {
    blurb:
      'One line for every tool the agent uses. It says in plain words what each is doing, and opens to what came back.',
    useWhen: 'The agent looks things up or acts in other systems, and people want to see what it touched.',
    does: [
      'Says what each tool does as a sentence, in the tense of its state: “Checking stock”, then “Checked stock”.',
      'Lets the tools take turns on one line, so the chat under it stays where it is. Then it sums up: “Used 3 tools”.',
      'Opens to a row for each tool, with the one thing that came back at its end: “All in stock”.',
      'Gives each tool its own small icon. While the tool runs, a light travels round it and across the words.',
      'Opens each row to what was sent and what came back, as plain labels and values, not raw code.',
      'Keeps the tool’s real name and the time it took in small type, for the people who build with it.',
      'A failed call keeps the line, says why in one sentence under it, and offers one more try.',
      'On a phone or a narrow card the result drops under the words of its row.',
    ],
  },
  'checklist-review': {
    blurb:
      'The agent checks a document against your rules. Every verdict sits in a grid: change the ones you disagree with, then send.',
    useWhen: 'An agent checks something against a list of rules, and a person signs off on the result.',
    does: [
      'Names the four verdicts once, as columns, with how many rules stand under each.',
      'Puts each rule’s mark in its column, so the fails and the questions stand out at a glance.',
      'Lights the row and the column under the pointer together, and says in a small label what a place holds.',
      'Lets the agent’s verdicts stand. A press on another column changes one, and the mark fills to show it is yours.',
      'Opens a rule to say why, where in the document, and the note the agent drafted, which you can edit.',
      'Has one button, never greyed out. It says what goes with the review: “Send with 2 notes”.',
      'Sent, the card folds into one row with a green check, “Review sent with 2 notes”. A press opens the grid again.',
      'On a phone or a narrow card the columns fold into the rows, and an open row gets four named buttons.',
    ],
  },
  'what-changed': {
    blurb:
      'A side panel with every change the agent made, a few lines each. Read them, step through them, undo the one you do not want.',
    useWhen: 'An agent changed several things, and you want to see exactly what before you move on.',
    does: [
      'Slides in from the right as a floating panel over a dimmed page. Escape, the cross or a press outside closes it.',
      'Gives each change its own block: what was wrong, the file, and only the lines that changed.',
      'Marks the exact words that differ inside the old and the new line.',
      'Walks through the changes with two arrows and a count, the one being read lit a little.',
      'After the fixes each block has one Undo. Before them the same panel shows what would change, with a box to tick.',
    ],
  },
  'review-findings': {
    blurb:
      'What the agent found, as a list in the chat. Pick what to fix, press once, and watch the fixes go in one by one.',
    note: 'You may have seen an older form of this in Claude Code. I reworked it to be easier to use: each finding opens for more detail, you untick what to leave alone, and you watch the fixes go in one by one.',
    useWhen: 'An agent reviews work and comes back with several things it can fix itself.',
    does: [
      'Lists each finding in one line, worst first, with its file under it and the reasoning one click away.',
      'Says how bad each one is in one colour-coded word at the end of its row: Critical in red, Bug in amber, Nit plain.',
      'Counts the findings still open in a small number beside the title. It rolls down as the fixes land.',
      'Starts with every finding ticked. Untick what the agent should leave alone, and the button counts along.',
      'Never greys the button out. Fix turns into Stop while the fixes run, then into “Fix the other 2”.',
      'Fixes one at a time: the row in hand is lit, its box turns into a spinner, then a drawn check and what changed.',
      'Folds away what was not picked, and says how many were left as they are.',
    ],
  },
  'stop-to-a-safe-state': {
    blurb:
      'Stop does not cut the agent off mid-item. It finishes the one in hand, shows where things stand, and lets you go on or go back.',
    useWhen: 'An agent works through a batch, and a stop halfway could leave a record half-changed.',
    does: [
      'Gives each item its own cell of a slim bar (one joined bar past 24), so the run reads at a glance: done, in hand, not started.',
      'On Stop, finishes the item in hand first, and the key says “Stopping” until it has.',
      'Then says where things stand, right under the cells: how many are done, how many were never touched.',
      'Makes one promise in words: nothing was left half-done.',
      'Turns Stop into Resume and opens Undo next to it, or under it on a narrow card. Undo drains the cells back, the last one first, and counts what is left to put back.',
      'Ignores the second press of a double click, so a fast double press on Stop never resumes the run.',
    ],
  },
  'plan-that-ticks-off': {
    blurb:
      'The agent’s plan, ticking off as it goes. When it needs you, the question opens inside the step it holds up.',
    useWhen: 'An agent works through several steps and sometimes cannot go on without a decision from you.',
    does: [
      'Lists the steps and ticks them off, with the one in progress lit.',
      'Puts the question inside the step that waits, in the same card, not in a second one.',
      'Keeps colour to one small amber ring on that step. The corner says “Waiting for you” in plain white.',
      'Makes each choice its own key to press. One click answers and brings the next question.',
      'Names the agent’s own pick in grey words, offers a way to type your own, and a way to skip when it has a pick for all that is left.',
      'Leaves your answers under the step, and goes on.',
    ],
  },
  'low-confidence-highlight': {
    blurb: 'The agent marks what it is not sure of. You settle each one with a click and leave the rest alone.',
    useWhen: 'An agent reads or fills many fields, most of them right, and a person checks the result.',
    does: [
      'Leaves what it is sure of as plain text, so the eye goes only where it is needed.',
      'Offers both readings as keys of the same weight, and a way to type a third.',
      'Lights only what is in doubt: the one digit or the one word where the two readings differ. Nobody has to compare them letter by letter.',
      'Says why it is not sure in a few words under the keys, amber until you settle it. Nothing under them moves.',
      'Counts what is left in the corner, and lights Save once nothing is.',
      'Until it is saved, a settled value can be opened again with a click, so a slip is not final.',
      'Saved, the card folds into one row, “Invoice saved”, that opens on a press.',
      'On a phone or a narrow card the label goes over its value, so both readings stay whole.',
    ],
  },
  'prompt-box': {
    blurb: 'Where you tell the agent what to do. It keeps taking messages while the agent works, and lines them up.',
    useWhen: 'People talk to an agent that takes a while, and think of the next thing before it is done.',
    does: [
      'Grows with the text, up to six lines, then scrolls inside.',
      'Lights the send button once there is something to send. Enter sends, Shift and Enter makes a new line.',
      'Shows the shortcut once you type: “Enter ↵” comes out from behind the button and settles beside it.',
      'Shows attached files as chips in the box, each with a way to remove it.',
      'While the agent works, Stop splits off from Send like a drop and settles beside it. Send never moves.',
      'Or, with one setting, Stop takes Send’s place while there is nothing to send.',
      'Takes a message sent in the meantime and holds it above the box as “Next”, until its turn.',
    ],
  },
  'agent-picker': {
    blurb: 'Pick the model, how hard it works, and the model its sub-agents run on, from one key in the prompt box.',
    useWhen:
      'A product lets people choose the model, and big tasks go faster when a head agent hands parts of them to sub-agents.',
    does: [
      'Shows the whole pick on one quiet key: the model, its effort and, when sub-agents are on, their model.',
      'Lists the models with one line on what each is good at. The picked one carries a check; a key from 1 to 9 picks one.',
      'Draws effort as a row of bars that light up to the picked level.',
      'One Sub-agents row: Off, or the model they run on, which can differ from the head’s.',
      'Opens the effort and sub-agent lists beside the models, on the side with room, or over them on a phone.',
      'The new pick rises into the key; the buttons at the far end never move.',
    ],
  },
  'dry-run-preview': {
    blurb:
      'The agent rehearses a big action on your real data and shows what would change. Nothing happens until you say so.',
    useWhen: 'One instruction touches hundreds of records, and a mistake would be slow to undo.',
    does: [
      'Says how many records would change, as one large number.',
      'Shows two real records, before and after, and how many more there are. While it rehearses, a skeleton holds their place.',
      'Points out what it would leave alone, and why.',
      'Keeps “Nothing changed yet” in the corner until you run it for real.',
      'Run for real counts the same number up again, this time as it happens.',
    ],
  },
  'approval-inbox': {
    blurb: 'Everything that waits for you, in one stack. Decide the top one and the next moves up.',
    useWhen: 'Several agents ask for a yes through the day, and the requests would otherwise be scattered.',
    does: [
      'Piles every request in one place and counts them beside the title.',
      'Shows one at a time: what it is, and why it waits.',
      'Gives Approve and Decline the same weight. No swipe: a risky action should take a deliberate click.',
      'Lifts a decided card off the pile and moves the next one up.',
      'Spreads into a list to decide in any order. A decided card keeps its place there until you leave the list, so nothing slides under the pointer.',
      'Keeps the last decision in a line with Undo.',
    ],
  },
  'thinking-line': {
    blurb: 'One line says what the agent is doing right now. Open it to follow every step.',
    useWhen: 'The agent needs more than a second or two before it answers.',
    does: [
      'Names the step in progress in a few words, and swaps the words as the work moves on.',
      'Counts the seconds, so a long wait still looks alive.',
      'Opens into a trail: the live step, the one before it, and the earlier ones tucked behind one row.',
      'Folds into “Thought for 7s” when the answer starts. The trail stays one click away.',
      'Keeps a Stop button at the far end of the row, where it never moves, and says how far it got when stopped.',
    ],
  },
  'decide-first': {
    blurb: 'You make your call before you see the agent’s. Then the two sit side by side.',
    useWhen: 'A person reviews what an agent decided, and seeing its answer first would pull them toward it.',
    does: [
      'Keeps the agent’s call off the card until you have made yours.',
      'Asks for your call first, with every choice at the same weight.',
      'Shows both calls once you have made yours, and says plainly when they differ.',
      'On a difference it asks once more, then records whose call stood.',
    ],
  },
  'autonomy-dial': {
    blurb: 'One knob sets how much the agent does alone. The list under it shows what that means.',
    useWhen: 'People want different amounts of help, and trust grows over time.',
    does: [
      'Puts every level on one scale, from suggesting to acting alone.',
      'Shows what each level means for real actions, so nobody has to guess.',
      'Keeps asking before what cannot be undone, at the highest level too.',
      'Lets one action be set by hand from a menu at the end of its row. It keeps that when the dial turns.',
      'Turns by drag, by a click on a level’s name, and by the arrow keys.',
    ],
  },
  'autonomy-rail': {
    blurb: 'A knob rolls along a rail to set how much the agent does alone. The list under it shows what that means.',
    setup: { line: 'shape="rail"', does: 'draws the rail. Without it you get the autonomy dial.' },
    useWhen: 'The same choice as the autonomy dial, in a panel or a sidebar with little height to spare.',
    does: [
      'Puts every level on one rail, from suggesting to acting alone, in a third of the dial’s height.',
      'Rolls the knob one full turn from stop to stop, so its mark always lands on the level’s name.',
      'Shows what each level means for real actions, and keeps asking before what cannot be undone.',
      'Lets one action be set by hand from a menu at the end of its row. It keeps that when the knob moves.',
      'Moves by drag, by a press on the rail or a level’s name, and by the arrow keys.',
    ],
  },
  'source-linked-claims': {
    blurb: 'Every claim in an answer opens the passage it came from. A line with no source says so.',
    useWhen: 'An answer carries numbers or names somebody will act on.',
    does: [
      'Puts a numbered chip after each claim. Hover the words or the chip to peek, click to keep the card open.',
      'Shows the passage word for word, with the part that carries the claim lit up.',
      'Marks a line the agent could not back, and counts those lines under the answer.',
    ],
  },
  'risk-tiered-approval': {
    blurb: 'Small actions run on their own. Only the risky one stops and waits for you.',
    useWhen: 'An agent does many things a day and people have stopped reading what they approve.',
    does: [
      'Sorts every action into a tier, so most never ask.',
      'Names the rule that stopped the one that waits.',
      'Gives Approve and Decline the same weight, so the layout never pushes toward yes.',
    ],
  },
  'undo-window': {
    blurb: 'The agent acts on its own, tells you, and gives you ten seconds to take it back.',
    useWhen: 'An action is cheap to reverse for a moment, so asking first would cost more than it saves.',
    does: [
      'Says what was done, in the past tense, with the one detail that matters.',
      'Counts down on a dial and stops the clock while your pointer is on it.',
      'After the window the button leaves, so nothing promises an undo that no longer works.',
    ],
  },
  'clarifying-question': {
    blurb: 'The agent stops before it acts and asks one thing, with three answers at most.',
    useWhen: 'A request can mean two things and a wrong guess costs more than one question.',
    does: [
      'Asks one question, in the agent’s own line.',
      'Gives two real choices and a search, never more than three rows.',
      'Shows the one detail that tells the choices apart.',
      'The third row searches everyone else: type, and a panel drops with matches.',
      'The two choices stay clickable while you search.',
      'After a long run it can sit on the prompt box instead: the box grows to hold the question and stays in view while the chat scrolls. What you type there is the answer, and the question moves into the chat with it.',
      'When the answers are things to look at, two cuts of a film or two layouts, it shows them side by side. Point at one and it plays. The one you pick goes into the chat as your answer, and plays there too.',
    ],
  },
  'failed-step': {
    blurb: 'A run stops at the step that broke, says why, and picks up from there.',
    useWhen: 'An agent runs several steps and one can fail without undoing the rest.',
    does: [
      'Says why in one plain sentence, and what is safe.',
      'Asks once, with two ways forward.',
      'Keeps the finished steps. Retry starts at the broken one.',
      'Shows only the keys the app can act on, and takes a double-click as one press.',
      'Ends in red when the run gives up, in grey when someone stops it.',
    ],
  },
  'step-states': {
    blurb:
      'Every run as a row of small marks, one for each step, so a list of runs reads at a glance: what is done, what runs, what waits for you.',
    useWhen: 'An agent runs the same steps over many items, and a person watches several runs at once.',
    does: [
      'Gives each state its own mark: not started, running, waits for you, failed, skipped, done.',
      'Lines the marks up in one column, so the eye reads down the list, not across each row.',
      'Says where each run stands in one line under its name, typed in as it changes.',
      "Keeps amber for the one step a person must do, and puts Approve and Decline under that run's marks.",
      'Holds the room for those keys from the start, so no other run moves when one asks or is answered.',
      'Counts the runs that need you in the corner, says when one failed, and turns green when every run is done, or counts the ones a person stopped.',
    ],
  },
  'agent-handoff': {
    blurb:
      'The agent hands a job to a person with a short packet: why it stopped, what it found, what it would do. Then it takes the job back.',
    useWhen:
      'An agent reaches a step it may not take alone, like a refund over its limit, and a named person has to decide.',
    does: [
      'Says why it stopped in one line, with the limit it hit.',
      'Hands over a packet of the facts the person needs, so they decide without opening anything else.',
      'Shows who holds the job right now, and moves a dot along the line when it changes hands.',
      "Puts the agent's pick on the light key, and keeps the other way out one tap away.",
      'Takes the job back, then folds the whole card into one line: what it did and who was told, or a red “!” if it could not finish.',
      'Keeps the details one tap away under that line, and lets you dismiss it.',
      'Ignores a second click, a second Enter or a held key right after a press, so the key that has just turned into Approve is never pressed by mistake.',
    ],
  },
  'hand-over': {
    blurb:
      'Inside a chat, the agent offers a person for what it should not decide alone, passes on a short brief, and steps back while they talk.',
    useWhen:
      'A chat agent reaches a call it should not make alone, like who owns a team, and a person from your side should step in and talk.',
    does: [
      'Asks once, with two equal keys: bring in a person, or keep going.',
      'Opens into who is coming and the brief they get, three short lines you read and edit before it goes, so nobody asks you again.',
      'Keeps working on what it can while the person is on the way, and says so in one quiet line.',
      'Gives the person their name and mark in the chat, keeps your replies to them in the same card, and steps back to a strip with Hand back.',
      'Says when the brief did not go, and turns Send into Try again.',
      'Takes the job back with one line on what the person did.',
      'Says plainly when nobody is online and when the team will reply, and leaves it for them.',
    ],
  },
  'tool-permissions': {
    blurb:
      'Each tool the agent can use is set to Allow, Ask or Off. When it asks, the answer can change the panel right where you see it.',
    useWhen:
      'An agent works with tools that read, change or send things, and people need a say in which it may use alone.',
    does: [
      'Groups the tools by what they touch: looking up, changing, talking to people.',
      'Gives every tool the same three-way switch, so the panel reads down one column.',
      "Opens the agent's request under the list, with the thing it wants to send, so no switch moves.",
      'Makes Allow once the light key, the safe pick, and keeps Always allow one step away.',
      'Confirms Allow once with one wave of colour from the key, as the request folds away.',
      "Shows what Always allow changed: the row's switch slides and the row lights up for a moment.",
    ],
  },
  'confidence-threshold': {
    blurb:
      'A fader sets how sure the agent must be to act alone. Its past decisions stand above it as dots, and every one answers as you drag.',
    useWhen: 'An agent scores how sure it is, and a person decides where it may act alone and where it must ask.',
    does: [
      'Shows the cost of a setting on real past decisions, not on a promise.',
      'Colours each decision by where it would go: white on its own, amber to you.',
      'Marks the calls that turned out wrong, and turns them red where they would slip through.',
      'Counts all three under the fader, rolling like a mechanical counter.',
      'Answers a drag at once, and a click or a key with a glide and a ripple up each column.',
    ],
  },
  'connect-a-source': {
    blurb:
      'One row per tool the agent can read, with what it will look for there. Connecting turns the key into Cancel, then a check, and the agent starts looking.',
    useWhen: "An agent needs a team's tools before it can work, and some of them only an admin may connect.",
    does: [
      'Says on every row what the agent will look for there, before anyone connects it.',
      'Turns one key into the next thing it can do: Connect, Cancel, a drawn check. Never a greyed copy of itself.',
      'Shows what a source opened up the moment it is in, then what the agent is looking for there.',
      'Keeps what it reads and what it never does one press away, under the name.',
      'Lets a person ask the admin with a ready line they can change, then shows the ask and what is missing until it lands.',
      'Lets Continue work from one source on; pressed with none, it lights the rows instead of going grey.',
    ],
  },
  'found-for-you': {
    blurb:
      'What the agent found in a connected tool, one finding at a time, with the words it read and why it picked them. Use it, skip it, or say which doc wins.',
    useWhen:
      'An agent pulls facts from a team’s docs, and a person should see each source before the agent relies on it.',
    does: [
      'Leads each finding with why the agent picked it, then the doc’s words with its name and age under them. Where it lives is one press away.',
      'Gives Use this and Not this the same weight. The pressed key takes the row, then asks once whether to keep it in sync.',
      'When two docs disagree, marks only the words that differ and lets one press pick the source of truth.',
      'Folds a settled finding to one line with a Change key that brings it back, and the next one rises in.',
      'When nothing is found, offers to search for the doc in place or to skip it for now.',
    ],
  },
  'while-you-were-away': {
    blurb:
      'What the agent did while you were gone, in one sentence and three tiers of risk. Open a tier to see each change, undo what you still can, and answer what waits.',
    useWhen:
      'An agent keeps working while people are away, and they need to know what changed when they come back, without reading a log.',
    does: [
      'Leads with one sentence from the agent on what matters, typed in.',
      'Sorts everything else into three tiers by risk: what it did on its own, what can still be undone, and what waits for you. Each says how many and the latest one. Only what waits is amber.',
      'Opens a tier to its list: what changed, what set it off, and when. Undo sits on every change that can still be taken back.',
      'Folds an undone change to its first line, with Redo in the same place.',
      'Gives Approve and Decline the same weight. The answer takes the row, and the tier says what you decided.',
      'Marks it all as seen in one press. What still waits stays on the card; once nothing does, the card eases down to “All caught up”.',
      'When nothing happened, says so in one line and nothing else.',
    ],
  },
  'data-table': {
    blurb:
      'Runs, approvals and agents in one table, with tabs to switch. Pick rows and a bar rises from the foot; on a phone it turns into a list.',
    useWhen:
      'People look across many runs, requests or agents at once: to compare them, act on several together, or set their order.',
    does: [
      'Switches between tables of different rows and columns with tabs, each counting its rows.',
      'Raises a bar from the foot of the box once a row is ticked, over a blur that builds up under it. It counts what is picked, holds its count while it leaves, and asks inside itself before anything that cannot be undone.',
      'Sorts by a column in three presses: up, down, off. The rows glide to their new places.',
      'Moves rows by their grip, the arrow keys or the menu. The rows they pass glide out of the way.',
      'Opens a row beside the table, with every column of it, the hidden ones too.',
      'Hides and shows columns, and steps the less needed ones out on a narrow box.',
      'On a phone becomes a list: one row each with its title, one line, a value at the end and its state under it, in groups that count their rows from four up.',
    ],
  },
  'agents-in-parallel': {
    blurb:
      'One job split across several agents that run at the same time, drawn as a fork and a join. One gets stuck and asks in its own row, and the others keep going.',
    useWhen:
      'A lead agent hands parts of one job to several agents at once: research, checks, comparisons. A single progress line hides which part is slow, and one question should not stop the rest.',
    does: [
      'Draws the split: one point for the lead, one branch per agent off the same trunk, one point where it all comes back.',
      'Gives each agent a row: a mark, its share of the job, and the step in hand, lit by a band of light while it runs.',
      'An agent that gets stuck turns its mark into an amber ring and asks right in its own row, with two keys.',
      'The others never wait for it. They finish and say what they brought back.',
      'Opens one question at a time. Another that comes meanwhile waits in its row as “1 question”, so no key moves.',
      'An agent that fails says why beside a red “!”, and waits for Skip or Retry.',
      'Counts in the corner what needs you first, then what still runs.',
      'Merges nothing until every agent is back, and says how many it still waits for.',
      'Ends on one line with a green check: what came of it all.',
      'Folds the branches away once every agent is back, behind that one line. Summary opens them again.',
      'Keeps what an answer left out in a darker strip under the card, where it can be brought back.',
    ],
  },
  'named-reviewer': {
    blurb:
      'A sign-off that belongs to one person by name, not to “a reviewer”. Their name is on the card and on the key, and passing it on moves it to one other person.',
    useWhen:
      'An agent has prepared something a person must answer for: a payment run, a contract, a release. A review that belongs to a team belongs to nobody, and gets approved without being read.',
    does: [
      'Names one person as the reviewer, with what they are and since when it is theirs.',
      'Puts their name on the white key: “Sign off as Ingrid Solheim”. A signature is a name, not a click.',
      'Says in one line what the signature sets off.',
      'Pass on opens the people it can go to, under keys that stay put. One press moves it: there is never a second reviewer.',
      'Someone who is away is listed with the reason and cannot be picked.',
      'Once passed on, the keys are gone, the card names the new reviewer, and it can be taken back.',
      'Signed, the reviewer’s row is the record: who, what they are, and when.',
    ],
  },
  'sample-before-scale': {
    blurb:
      'Before the agent does something 1,200 times, it does it five times for real and stops. You check the five, mark any that is wrong, and only then does the rest run.',
    useWhen:
      'An agent is about to repeat one action over many records: send, archive, re-price, re-tag. A rehearsal cannot show everything, and a mistake made a thousand times is a thousand mistakes.',
    does: [
      'Does a few for real, one after the other, and stops. Nothing else is touched until you say so.',
      'Draws the sample as a few cells and everything else as one long bar, so “a few first” is seen, not read.',
      'Lists the few with what exactly was done to each, so each can be judged.',
      'A press on a row marks it wrong: an amber ring with a point in it. Another press takes that back.',
      'With all of them right, the white key runs the rest and names how many: “Run the other 1,195”.',
      'With one marked wrong, the same key no longer runs the rest. It takes a new sample.',
      'While the rest runs, the list folds away and the long bar fills. Once done, the bar goes and one line says so.',
    ],
  },
  'masked-before-sending': {
    blurb:
      'A text is about to leave for another service. The personal details in it are covered first, each cover as wide as its words, and you can let one through before you send.',
    useWhen:
      'An agent hands text to something outside the product: a translator, another model, a search. Names, card numbers, emails and phone numbers should not travel with it unless a person says so.',
    does: [
      'Shows the exact text that will leave, not a summary of it.',
      'Covers each detail with a bar as wide as its words, so the text does not move, and writes on it what kind of detail it hides.',
      'Draws the covers one after the other once the agent has looked, so you see what was found.',
      'A press on a cover lets that one detail through: its words show on an amber wash. Another press hides it again.',
      'Counts under the text what is hidden and, in amber, what will be sent as it is.',
      'Sent, the card folds into one row, “Sent with 4 hidden”. A press opens the text, the record of what left.',
      'A screen reader hears each detail by its kind while hidden, and by its words once let through.',
    ],
  },
  'spend-limit': {
    blurb:
      'What the agent has spent against its limit, as one figure and one meter. Before a step that would go over, it stops and asks, and the meter shows how far over that step would land.',
    useWhen:
      'An agent’s work costs money as it goes: model calls, searches, paid data. Someone set a limit, and the agent should never find out it was too low by spending past it.',
    does: [
      'Shows one figure, spent of limit, and one meter. The limit is a mark that stands taller than the bar.',
      'Stops before the step that would go over, not after it, and says what that step costs and by how much it is over.',
      'Draws the waiting step on the meter, hatched because it is not spent yet. The meter makes room, and what lies past the limit’s mark is amber.',
      'Offers higher limits in a switch beside the keys. Pick one and the meter answers at once: the mark moves and the amber goes.',
      'The main key always says what it will do: “Allow this step” keeps the limit, “Raise to €10.00” changes it.',
      '“Stop here” ends the run and says that nothing more was spent.',
      'Takes money as numbers and writes it through one function, so your app sets the currency and the format.',
    ],
  },
  'teach-a-rule': {
    blurb:
      'You corrected the agent once. The card shows the change, the rule it takes from it and how far that rule would reach, so one fix becomes a rule only when you say so.',
    useWhen:
      'A person edits or overrules what an agent made: a greeting, an amount, a category. The agent could learn from it, but one fix is not yet a rule, and a wrong rule repeats itself on everyone.',
    does: [
      'Shows the change in one line: what the agent wrote, struck out, and what you made of it.',
      'Puts the rule in plain words in a field, so you can rewrite it before it counts.',
      'Starts at the narrowest reach, this one customer. A wider one is a deliberate press.',
      'Says how far each reach goes, beside the switch: “About 140 replies a week”.',
      'Save is never switched off. Pressed with no rule written, it says what is missing and goes to the field.',
      'Saved, the card folds to one line with the rule, its reach and Undo.',
      '“Not now” keeps the change for this once and leaves a way back to the question.',
    ],
  },
  'take-the-wheel': {
    blurb:
      'The agent works on a screen you can watch, its pointer on it. One key takes the wheel: the screen is yours until you hand it back, and the agent picks up from where you left it.',
    useWhen:
      'An agent uses a browser or an app for someone: it books, fills in forms, clicks through a site. Some steps are not its to take, such as a password, a payment or a choice only the person can make.',
    does: [
      'Shows the screen the agent works on, with the address of the page over it and the agent’s pointer on it, named.',
      'Says the step in hand in one line under the screen, with a band of light for as long as it works.',
      'Takes no clicks while the agent drives, so a stray press never fights its pointer.',
      'Stops at what the agent must not do and says why: “It never types your password.” The key turns white.',
      'Take over: the agent’s pointer goes, a ring stands round the screen, and clicks and keys land on the page.',
      'Keeps the key in one place. It turns from Take over into Hand back, so nobody looks for the way out.',
      'Handed back, the agent reads the page as you left it and carries on from there.',
    ],
  },
  'talk-to-type': {
    blurb:
      'Hold the mic and talk: the words land in the box as you say them, and your voice runs along its edge. Slide away to throw a take out, slide up to keep it listening. Nothing is sent until you have read the words and fixed what was misheard.',
    useWhen:
      'People would rather say it than type it: on a phone, on the move, or for a long request. Speech gets words wrong, and a wrong word in an order to an agent is a wrong action.',
    does: [
      'Hold the mic to talk, let go to stop. A quick tap keeps it listening hands-free until you tap again.',
      'While held, slide left to throw the take away: past the line the hint turns into a bin and the words dim. Slide up to the lock to keep it listening with no hand on it.',
      'Draws your voice in a slow drift of soft colour, from the loudness your app hands it: as bars along the box’s bottom edge, as a soft wave there, or as a grainy glow that turns round the edge of the box.',
      'Lands the words in the box one by one as they are said. The last few, still being guessed, stay grey and may change before they settle.',
      'Never sends by itself. When you let go, the caret waits at the end of the words, so you can fix one before you send.',
      'Send while it listens stops first and waits for the last words to settle, so it never sends a word speech was still unsure of.',
      'Keeps the mic and Send in their places in every state. Only the mic’s face changes: a square once it listens hands-free.',
      'Works from the keyboard: hold Space on the mic to talk, Escape while held to discard, the up arrow to keep it on, Escape when hands-free to stop. A screen reader presses once to start and once to stop.',
    ],
  },
  'heard-it-right': {
    blurb:
      'What it heard you say, with only the words it is not sure of marked. One press on a word shows both ways it could have heard it, and nothing is done until every marked word is settled.',
    useWhen:
      'A person speaks a request to an agent and speech to text is unsure of a word that changes what happens: a number, a name, a place. Acting on the wrong one books 50 seats instead of 15.',
    does: [
      'Lands the words in the person’s bubble one by one as they are heard, with their voice as a wave under it.',
      'Or, with one setting, the voice runs along the bubble’s own foot as bars in soft colour, and their room closes once it has heard.',
      'Marks only the words it is not sure of, with a dotted amber line. Everything it is sure of stays plain.',
      'One press on a marked word opens a small card right under it: the two ways it could have heard it, at the same weight, and a pencil to type another.',
      'When the app can play the recording, the card also holds just that bit of it, lit from left to right as it plays, to hear it again before choosing.',
      'Picking swaps the word in place: only that word moves, and the line under it goes.',
      'The key to go ahead is never switched off. Pressed while words still wait, it opens the first of them; pressed once all are settled, it acts once, so a double tap never books twice.',
      'Counts what is left beside the key, rolling only the digit, and lights the key once nothing is.',
      'A screen reader hears each marked word with what else it could be: “50, not sure, also heard 15”.',
      'Leaves the agent’s own lines to the app: it places the one that asks between the bubble and the key, and can hold the key back until that line is out.',
    ],
  },
  'voice-note': {
    blurb:
      'What an agent says, kept to listen to when you like. Play and pause, drag to any moment, go faster or put it away. It sits in the chat, as a small player, a wave or an orb.',
    useWhen:
      'The agent has more to say than a person wants to read: a summary on the drive, a briefing between meetings, a long answer on a phone.',
    does: [
      'Sits in the chat as a voice bubble: a play key, the recording as bars that light up in the voice’s colours as it plays, the time and the speed.',
      'Moves to any moment with a press or a drag along the recording, or 5 seconds at a time with the arrow keys.',
      'Goes from 1× to 1.5× to 2×, the figures rolling.',
      'Folds to its play key when closed. One press opens it and plays on.',
      'As a small player, the voice comes off the play key as one wave of coloured light, a little out of focus, while it plays.',
      'As a wave, soft curves rise and fall with the voice. As an orb, a soft-edged sphere turns over a fainter one, their edges swelling out in waves as it speaks, with the sentence being said under it, each word lit as it comes.',
      'Takes the time and the loudness from your app. Without a loudness the voice lies still: it never makes one up.',
    ],
  },
  'voice-session': {
    blurb:
      'A live voice call with an agent. One figure shows who is talking, one word says whether it listens, thinks or speaks, and Mute and End never leave their place.',
    useWhen:
      'People talk to an agent instead of typing: support lines, booking, a hands-busy helper. With no screen to read, they need to know at a glance whether it hears them, is working, or is talking, and to cut it off at any time.',
    does: [
      'Draws whoever is talking as their voice, in a slow drift of soft colour: the person bright, the agent softer, mirrored round a middle line. New bars come in at the right.',
      'While it thinks, the bars settle into a row of dots and a slow light passes along them. Muted, the dots rest, faint, and nothing moves.',
      'Says the same thing in one word under the figure: Listening, Thinking, Speaking, You cut in, Muted.',
      'Shows the line in progress: the person’s words land whole, the agent’s are typed in step with its voice. The line before steps back, smaller and faint.',
      'Lets the person cut in. The agent stops mid-sentence, its line ends on a dash where it was cut, and the rest is never shown.',
      'Keeps Mute and End the same size and in the same place for the whole call. Muted, the key stays lit and says Unmute.',
      'Takes each voice’s loudness from your app once a frame, the person’s microphone and the agent’s own audio, so real sound drives the bars. Without it the bars stay flat, never a made-up wave.',
    ],
  },
  'read-back-before-acting': {
    blurb:
      'Before an agent on a call does something that cannot be taken back, it says the action aloud in full while the facts fill in. A spoken yes lights the key, and only a tap sends.',
    useWhen:
      'A voice agent is about to move money, delete something or send a message for someone. Speech is easy to mishear and a spoken “yes” is easy to say by accident, so the action must be heard in full and confirmed by hand.',
    does: [
      'Says the whole action aloud first, typed in step with the voice, before there is anything to press.',
      'Fills the facts as it names them: each value lands in its row the moment the agent says it.',
      'Shows who has the floor in one row: the agent’s voice in grey while it reads, yours in white while it listens, and your words as they are heard.',
      'Keeps the two answers at the same weight until you speak, so the layout never pushes toward yes.',
      'A spoken yes lights Send and says why nothing happened yet: voice never sends money on its own.',
      'A spoken no or wait holds it, and the keys stay as they were.',
      '“Say it again” reads the action once more, as often as you like.',
      'Tapped, the keys give way to what is being done, then the card folds into one row that says what was done. A press opens the facts and the time.',
      'If it fails, the keys come back with the reason, and a tap tries again.',
      'Takes from your app how far the agent’s voice has read, and each voice’s loudness once a frame, so the facts land and the bars move with the real voices.',
    ],
  },
  'listen-in-and-take-over': {
    blurb:
      'A person listens to an agent’s live call as it is said. When the call goes past what the agent may do, one line says so, and one press takes over without the caller hearing silence.',
    useWhen:
      'An agent answers calls and a person watches over several at once: support, billing, bookings. Most calls need nobody, but when one asks for more than the agent may give, the person must step in at once, in the same place every time, while the caller keeps hearing someone.',
    does: [
      'Shows the call as it is said: the agent’s words typed in step with its voice, the caller’s landing one at a time, the newest at the foot. Scroll up to read back, and it stays put until you return to the foot.',
      'Keeps a small live meter in the pill that rises while anyone on the call talks, and rests while nobody does.',
      'Says in one line when the call goes past the agent’s limit, with a ring mark, and turns the key white. Nothing else on the card is amber.',
      'Takes over with one press or T, at any moment, flagged or not. The agent tells the caller a colleague is coming, then you are on. A press within 400ms of the last is ignored, so a double click never takes over and hands straight back.',
      'Marks each hand-over in the transcript with the time, so the record says who spoke when.',
      'Gives a screen reader each line once, when it is final (all of it shown, unless your app says otherwise), so live speech recognition is never read out word by word.',
      'Keeps one key in one place: it turns from Take over into Hand back, and its width never changes.',
      'Prints T on the key as a key cap, on screens with a keyboard. One key as wide as the card, so there is nothing else at the foot.',
      'Takes the voice’s loudness from your app once a frame, so the call’s own audio drives the meter. Without it the meter stands still: it never makes up a voice.',
    ],
  },
  'after-the-call': {
    blurb:
      'What happened on a call an agent took, on one card: the call as one strip of both voices, what waits for you, what it did, and what was said. Every line plays the call from its own moment.',
    useWhen:
      'An agent answers calls on its own, for support, bookings or billing, and a person reads them afterwards. A summary alone asks them to trust it. Here each line can be checked against the call with one press, and the one thing the agent could not decide comes first.',
    does: [
      'Draws the whole call as one strip from your recording’s loudness: the caller’s voice in white, the agent’s in grey, silences as dots. With no loudness given, each turn is level bars, never a made-up voice. Marks above it show where the ask and each action happened.',
      'Puts what waits for a person first, with two keys of the same weight. The pressed one takes the row, then the row settles into a record: “Refunded €340.00 to Maya”, “By you at 14:20”.',
      'Gives every line its own stretch of the call, and the whole row plays it: press “Refund €340.00 to Maya” to hear the moment it was asked for, and press again to pause. The rest of the strip steps back, what has been heard lights, and a quoted line lights word by word.',
      'Keeps the stretches the card points at bright on the strip and lets the rest of the call step well back.',
      'Shows one thing in white: what waits for you, in the card’s only box. What the agent did is grey, and what was said is folded away until you open it.',
      'Ties each row to the call: point at a row and its mark grows on a soft disc and its stretch of the voices lights. Point at a mark and its row lights.',
      'Keeps Undo beside what can still be taken back, and folds it away once used.',
      'The strip is a slider: Space plays and pauses, the arrows move 5 seconds, Home and End jump. The marks answer the pointer only, since each row’s time does the same from the keyboard.',
    ],
  },
  'edit-and-resend': {
    blurb:
      'Change what you asked, right where you asked it. Each send is a version, and the message and its answer switch together.',
    useWhen: 'People rephrase a question after reading the answer, and want to compare what each wording got them.',
    does: [
      'Shows Edit and Copy under the message while the pointer is on it or the keyboard is in the row, and always on a touch screen.',
      'Turns the message into a box in the same place, at the same width, so nothing else in the thread moves. It grows with the text.',
      'Sends with Enter or the white key, cancels with Escape. Shift+Enter starts a new line.',
      'Lets the old answer fade and give up its room, then types the new one in.',
      'Keeps every try. A switch under the message steps through the versions without moving from under the pointer, and the message and its answer change together.',
      'Leaves a chevron with nowhere to go in place, dimmed, and its name says why.',
      'Makes a new version at the end when an older one is edited, so nothing is overwritten.',
      'Steps the versions with Left and Right from the keyboard, and says “Version 2 of 3” once to a screen reader.',
    ],
  },
  'failed-answer': {
    blurb:
      'An answer that stops before its end keeps every word that arrived, says in one line what went wrong and what happens next, and offers the one key that helps.',
    useWhen: 'An answer can be cut off half-way: by the network, by a usage limit, or by the person pressing Stop.',
    does: [
      'Keeps every word that arrived, ending where they stopped. No full stop is added, and no dot or caret is left at the end.',
      'Lost connection: a red “!”, “Trying again in 0:04” counting down, and “Retry now”. Offline, it waits and tries the moment the connection is back.',
      'Reconnecting is one word with a band of light. Once through, the line folds away and the answer carries on from its last character, never typing a word twice.',
      'A reached limit is not a fault, so it has no red: a grey clock, when the limit resets, and “Copy what arrived”.',
      'Stopped offers “Continue” and “Try again”. A fresh answer keeps the old one as version 1 of 2.',
      'Is read out once by a screen reader when the line opens. The countdown is never read.',
    ],
  },
  'commands-and-mentions': {
    blurb:
      'Type “/” for a tool or “@” for a person or a file. A menu opens beside what you typed, and what you pick becomes a chip in the text.',
    useWhen: 'People hand an agent tools, colleagues and files while they write, without leaving the sentence.',
    does: [
      'Opens a menu from a “/” or “@” that starts a word, hung beside it and grown from its corner.',
      'Draws a command’s chip in violet, apart from people and files. Rest the pointer on it, in the box or in a sent message, and a small card says what the command does.',
      'Narrows as you type, and lights the letters you typed in each name.',
      'Groups “@” into People and Files. Past five rows it scrolls, its foot fading only while there is more.',
      'Turns what you pick into a chip in the text, with the caret after it and a space.',
      'Backspace beside a chip lights it first, and the next one takes it out whole.',
      'Keeps the caret in the text the whole time: arrows, Home and End move the highlight, Enter or Tab picks.',
      'Escape closes the menu and leaves what you typed as plain text. With no match it says so, with a way to clear.',
    ],
  },
  'reply-to-a-line': {
    blurb:
      'Ask about one line of a long answer, not all of it. Select the words, press Reply, and they ride along with your question, so both of you know exactly what you mean.',
    useWhen:
      'Answers run long: a plan, a review, a summary. People want to question one step of it without retyping the step or leaving the agent to guess which one they mean.',
    does: [
      'Hangs a small Reply key just over the end of words selected in an answer, growing from the corner nearest them. A selection anywhere else gets no key.',
      'Turns the picked words into a quiet grey wash that stays in the answer while the quote waits in the box.',
      'Puts the words in the box as a quote, whole, with a fine rule and an × to take it out, and the caret under it.',
      'Carries the quote into the sent message, two lines at most, above the question.',
      'Scrolls the answer back to the quoted words when the quote in a sent message is pressed, and lights them for a moment.',
      'Picks a sentence at a time from the keyboard: Tab to an answer, arrows to step, Enter to reply.',
      'Hangs Reply below the words under a finger, where the phone’s own menu is not.',
      'Says “Replying to: …” once to a screen reader when the quote is put in the box.',
    ],
  },
  'memory-notice': {
    blurb:
      'When the agent keeps something about you for later chats, a quiet line under its answer says what, in plain words. Press it to change the words or forget them, right there.',
    useWhen:
      'An agent remembers facts about people across chats: what they eat, how they like a report, who their manager is. Nothing should be kept that the person has not seen.',
    does: [
      'Settles in under the answer once it is out: a small bookmark, “Saved to memory” and the fact, as the words that are kept.',
      'Has no colour: keeping a fact is neither done nor waiting on anyone.',
      'Opens a small card from the notice on a press, a resting mouse or Enter: the fact, where and when it was kept, and two keys of equal weight, “Edit” and “Forget”. No close button; Escape or a press elsewhere closes it, but a press elsewhere never loses words being changed.',
      'Edit draws a field round the words where they stand, so nothing moves, and the keys turn into “Cancel” and a white “Save”. Enter saves.',
      'Forget turns the line into “Forgotten” with Undo for 8 seconds. A thin line drains under it, and waits while the pointer or the keyboard is on the row. Then the line folds away.',
      'Undo puts the fact back exactly, as “Back in memory”.',
      'Is said once to a screen reader: “Saved to memory: Dana is vegetarian”, then “Forgotten” and “Restored”.',
    ],
  },
  'side-panel': {
    blurb:
      'A long result opens beside the chat, so you can read it while you keep talking. Every rewrite is a new version, and the chat and the panel always point at the same one.',
    useWhen:
      'An agent writes something too long for a chat bubble, such as a document, a plan or a report, and people ask for changes to it in the chat.',
    does: [
      'Puts a card in the chat where the agent made each version: the document’s name, and “Writing…” with a band of light while it is written.',
      'Opens the panel from the right while the chat moves aside. The chat keeps its width, so no line in it wraps anew.',
      'Writes the text into the panel as it comes, and follows it down until you scroll up to read.',
      'Makes each change a new version. A switch over the text steps through them, and only the digit that changes rolls.',
      'Marks the section a version rewrote with a quiet rule in the margin, and takes it away 2 seconds after the words are in.',
      'Picks the card of the version the panel shows. Another card shows its version; the picked one shuts the panel.',
      'Shows a fine line under the head only once the text has scrolled under it.',
      'Covers the chat on a phone, with a back arrow instead of the close button.',
      'Moves the keyboard into the panel when a card opens it, and back to the card when it shuts. Escape shuts it.',
    ],
  },
  'draft-to-send': {
    blurb:
      'The agent wrote an email for you to send. It shows who gets it, lets you change any word where it stands, and nothing leaves until you press Send.',
    useWhen:
      'The agent writes something that goes out under the person’s name: an email, a reply, a message to a customer.',
    does: [
      'Shows who gets it, name and address, on the first row. The address is never hidden behind a hover.',
      'Lets the person type into the subject and the words where they stand: they sink into a box under the pointer and while the caret is in them.',
      'Offers three quick rewrites under the words: Shorter, Warmer and More formal. The new words are typed in, and a switch steps between the versions, with Send in one place the whole time.',
      'Keeps the email from going while a rewrite is still arriving: Send then says so in amber and moves focus to Stop. An empty email says “Write something first”.',
      'Stretches Send over Copy’s place while it says “Sending…”, never greyed, then folds the whole email into one small row: a green check, “Sent to Dana Whitlock” and the same key as a small Undo, which brings it back. Undo stays for five seconds: a thin line under the words shows the time left and stops while the pointer or the keyboard is on the card.',
      'Confirms it in colour: the moment the email has gone, one wide wave of blue, violet, pink and peach rises across the row and sinks.',
      'Lets a press pass while the key turns, so a double-click never undoes the send or sends again.',
      'Says when it went once the time to undo is up, and View opens the email that was sent.',
      'Sends with Cmd+Enter or Ctrl+Enter from the words. Copy puts the shown version on the clipboard.',
      'Keeps focus on the key as it turns, moves it to the next thing on the card when another control goes, and says each change once to a screen reader.',
    ],
  },
  'options-side-by-side': {
    blurb:
      'The agent found a few ways to do it and lays them side by side, the same facts on the same rows, with a Pick key under each. Its own lean is marked, never picked for you.',
    useWhen:
      'The agent found two to four real options (quotes, plans, times, suppliers) and the choice is the person’s: price against speed, cost against risk.',
    does: [
      'Puts the options in columns and the facts on rows, so every value stands level with the ones it is weighed against.',
      'Draws the best value in each row green and the rest soft, so the strengths read at a glance. A screen reader hears “best” after it.',
      'Marks the agent’s lean with a small grey “Suggested” and says why in one sentence under the card. Nothing is picked for you.',
      'Gives every option the same Pick key, so the layout never pushes toward one.',
      'Lifts the column under the pointer or the keyboard a little, so the eye can read down it.',
      'Picked, the card folds into one row, “Rail €356”. A press opens that option’s facts and what happens next.',
      'Change, at the end of the row, puts all the options back.',
      'On a phone the labels go over their rows as small captions, and the options stay side by side.',
    ],
  },
  'form-in-chat': {
    blurb:
      'When the agent needs a few details, it asks for all of them at once in a small form in the chat, filled in where it could. What it filled says where it came from, until you change it.',
    useWhen:
      'The agent cannot go on without three to six details, and asking one question at a time would take a dozen turns: booking, ordering, filing a request.',
    does: [
      'Asks for everything it needs in one card, under one line in the chat, so the person answers once.',
      'Fills in what it could find and says where each guess came from under its field (“From your calendar”), until the person changes it.',
      'Keeps the fields to what the agent needs: text, a count with two quiet keys, and options to pick any of.',
      'Never switches Send off. Pressed too early, it says under the empty field what is missing, in amber, and takes the keyboard there.',
      'Sent, the card folds into one row, “Details sent”. A press shows the answers, and Change opens the form again.',
      'Only the digit that changes rolls in a count; the arrow keys move it from the keyboard.',
      'On a phone each field takes its own row.',
    ],
  },
  'pick-a-time': {
    blurb:
      'The agent found the times that suit everyone. Pick a day, pick a time, and one key books it; the card then becomes the meeting. The time zone never leaves the card.',
    useWhen:
      'The agent sets up a meeting across people’s calendars and the person should choose the time, not find an invite already sent.',
    does: [
      'Shows only the times that suit everyone, a day at a time, with the days of the week in a strip and the week arrows in the corner.',
      'Keeps the time zone in the line under the title in every state, so a time is never read in the wrong zone.',
      'A day when nothing suits everyone still opens, and says so, rather than looking switched off.',
      'Keeps the room the busiest day needs, so changing day never moves the key under the times.',
      'The picked time takes a lighter paint, and Book names it: “Book 11:00”. Pressed again, the time is unpicked.',
      'Book pressed before a time is picked says “Pick a time first” and goes to the times. It is never greyed out.',
      'Booked, the times fold away and the meeting stays as facts, with a green Booked pill, Change and Add to calendar.',
      'Confirms it in colour: as the card becomes the meeting, one wide wave of blue, violet, pink and peach rises across it and sinks.',
      'If the time is taken by someone else first, one red line says so and the times come back without it.',
    ],
  },
  'order-summary': {
    blurb:
      'The agent put an order together and asks you to pay. Change a count or take a line out and the sums follow; the white key always says the exact total, and nothing is charged until you press it.',
    useWhen:
      'The agent is about to spend the person’s money on something it put together: a reorder, a basket, a booking with extras.',
    does: [
      'Lists each thing with its count, what it costs and ×, then the subtotal, delivery, VAT and total, then where it goes and what pays, each with a pencil in the × column.',
      'Puts the exact total on the white key: “Pay €412.60”. Change a count and the key says the new one; only the digits that change roll.',
      'Keeps a removed line in its place as one quiet line with Undo, so nothing under it moves and nothing is lost by a slip.',
      'Turns Pay into “Paying…” once pressed, never greyed; Cancel goes, as there is nothing left to cancel. The count boxes, × and the pencils go too, and every amount slides to the edge as plain facts.',
      'Paid, folds into one small row: a green tick, “Paid” and the total. A press opens what it was for, with the order number.',
      'Confirms it in colour: once it is paid, one wide wave of blue, violet, pink and peach rises through the row and sinks. Turned down, there is none.',
      'If the bank says no, one red line says so and that nothing was charged, and the white key becomes “Use another card”.',
      'Pressed with nothing left in the order, Pay says so in amber and takes the keyboard to Undo.',
      'The counts move with the arrow keys; a screen reader hears each change once, with the new total.',
    ],
  },
  'record-card': {
    blurb:
      'The agent found a record in another system and shows it as facts, with quick actions. Every action says which system it lands in, and the card says when its data was read.',
    useWhen:
      'The agent looked something up in a system the person also works in, a customer, a deal, a ticket, and the next step is often a small write back to that system.',
    does: [
      'Shows the record as label and value rows, the same as every Results card, with the money and dates as the app writes them.',
      'Gives one small amber mark to the one thing waiting on someone: “1 overdue” beside the open invoices.',
      'Says under the facts where they came from and when they were read: “From your CRM · read 2 min ago”.',
      'Names the system on every action: “Open in CRM”, and the call’s note is saved with “Save to CRM”.',
      'Log a call folds out a one-line note under the keys and puts the keyboard in it. Escape closes it.',
      'Saved, the note folds away and Last contact reads “Just now · call”, rising 5px, with a green check.',
      'Once the record is stale, the quiet refresh icon grows into a white Refresh key in the same place.',
      'Read again, a band passes once over every value, row after row, and the line says “read just now”.',
    ],
  },
  'generated-images': {
    blurb:
      'The agent made four images. Take one large with variations under it, or put two under one line and drag it to compare. Whatever is chosen is always clear, and every variation says which image it came from.',
    useWhen:
      'The agent makes pictures (a poster, a cover, a product shot) and the person chooses: one of a few takes, a closer variation of one, or the better of two.',
    does: [
      'Makes the four one by one: each square shimmers quietly until its picture fades in.',
      'Numbers every image, and shows Use, Vary and Look closer over the one under the pointer or the keyboard. On a touch screen they are always there.',
      'Use grows the image out of its place in the grid and makes four subtle variations under it; Vary makes strong ones. A Subtle or Strong switch makes them again.',
      'Writes “From 2” under every variation, and on the large image once a variation is chosen, so nothing loses where it came from.',
      'Shows the chosen one pressed into the card with a small check in its corner, and the large image is always that one. Pressed again, a variation goes back to the image it came from.',
      'Compare marks two images, then lays them under one line that the pointer drags or the arrow keys move.',
      'Use this says where the image went, with a green Used pill; Download’s arrow turns into a check for a moment, once the download is done.',
      'Moves focus to the card’s head when the control under it goes, and says each change once to a screen reader.',
    ],
  },
  'file-made': {
    blurb:
      'The agent made a file and hands it over. The card says what the file is and what is in it before anyone opens it: its sheets by name and their first rows, with a preview that opens in place.',
    useWhen:
      'The agent’s answer is a file: a spreadsheet, a report, an export. The person should see what is in it before they download it or send it on.',
    does: [
      'Names the file, with what it is under the name as the app writes it: “Spreadsheet · 3 sheets · 48 KB”.',
      'While the file is being made, says so in one line with a band of light, and which sheet it is on; only the digit rolls. Nothing stands in for the preview until there is one.',
      'Made, the preview folds open under the name: the sheets by name along its top, and the first three rows of the one picked, the last fading into the sheet.',
      'Pressing the rows or the chevron opens the whole sheet in place; switching sheets softens the new one in, and the preview eases to that sheet’s own height, the keys following.',
      'Download turns its arrow into a green check and says “Downloaded” for a moment; Open is the white key.',
      'If the file could not be finished, says where it stopped and why, with a red “!” and one white key, “Try again”.',
      'The chevron says “Preview” or “Close preview” to the left of itself; a screen reader hears each change once, in words.',
    ],
  },
  'code-change': {
    blurb:
      'The agent proposes a code change and the person reads it before anything is written: each file’s diff in grey, with its line numbers, and one key that says how many files it will write.',
    useWhen:
      'The agent wants to change code, config or any text file it can write. The person should read the change and decide, so nothing lands in their files on the agent’s word alone.',
    does: [
      'Names the change and where it would be written: “Round VAT on each line”, “billing-api · main”.',
      'Shows each file it touches as a tab with how many lines it gains and loses, “invoice.ts +6 −2”; a raised thumb slides to the file shown, and the box eases to that file’s height.',
      'Draws the diff in green and red: lines added are white with a green “+” on a faint green wash, lines taken out are struck through with a red “−” on a faint red one, and the lines kept sit soft between the two.',
      'Folds the lines the change leaves alone into one row, “12 unchanged lines”, that opens them in place; its chevron points down and flips.',
      'Long lines wrap under themselves instead of running off the edge, so every character of the change stays in view on a phone.',
      'The white key says how many files it writes, “Apply 2 files”, says “Applying…” while it writes them, and never greys.',
      'Applied, the card folds into one row, “Applied 2 files”, with Undo at its end. A press opens the diff again.',
      'If a file changed since the diff was written, nothing is written: a red “!” says which file, with one white key, “Show the new file”.',
      'A screen reader hears “Added:” or “Removed:” before each changed line, and each change of the card once.',
    ],
  },
  loader: {
    blurb:
      'What a tool or a file shows while the agent waits on it: a light runs round the icon and another crosses the words. Both stop together when the answer is in.',
    useWhen:
      'An agent connects, reads or makes something that takes a few seconds, and you want to show which thing it is waiting on.',
    does: [
      'Runs one light round the edge of the icon’s tile. Its tail fades in and it widens toward the end, so you can see which way it goes.',
      'Comes in white, or in the colours of the voice parts: blue, violet, pink and peach.',
      'Runs one light or two. Two go slower, half a turn apart, each with half of the colours.',
      'Fits three sizes of tile: 26, 36 and 60 pixels.',
      'Puts what came back where “Connecting” stood, or the reason it failed, with a key to try again.',
      'Says the name and the state to a screen reader. With motion turned down, the light stands still and the words are plain.',
    ],
  },
  'inline-check': {
    blurb:
      'The agent checks what you named right where it names it. Each address is a chip that shimmers while the tool runs, then turns green, red or amber, and the verdict types in after it.',
    useWhen:
      'An agent runs a few things a person gave it (email addresses, links, phone numbers, order numbers) through a tool, and each answer belongs next to the thing it is about.',
    does: [
      'Writes each address as a small chip in the answer, so the thing checked and its verdict share one line.',
      'Runs every check at once: each chip holds a spinner while a band of light crosses the address.',
      'Draws the verdict on the chip as it lands: a green check for deliverable, a red warning for not deliverable, an amber question when the tool can’t tell.',
      'Types the agent’s words after a chip only once its check is back (“is not deliverable: no mailbox by that name”), so nothing is said before it is known.',
      'Copies the address on a press. “Copied” takes its place for a moment, and the line does not move.',
      'A screen reader hears each check when it starts and its verdict when it is back.',
    ],
  },
  'files-edited': {
    blurb:
      'What the agent just wrote, file by file: how many lines each one gained and lost, its lines one press away, and a way to put back one file or all of them.',
    note: 'You may have seen an older form of this in Claude Code. I reworked it to be easier to use: a file opens to its lines in place, one file can be put back without the rest, and a file the agent made says so.',
    useWhen:
      'An agent writes to files on its own (code, config, notes) and the person should see what landed, read any of it in place, and take back what they do not want.',
    does: [
      'Counts the files while the agent writes them, “Editing 3 files”: the file in hand turns and its counts tick up. Done, the title says “Edited 4 files”.',
      'Gives each file one row: a mark for code or text, its name, its folder in faint, and what it gained and lost in two columns that line up down the list, “+6 −1”.',
      'Says “New” for a file the agent made, where the lines taken out would be.',
      'Opens a file’s lines under its row: lines added on a green wash, lines taken out struck through on a red one, and the lines left alone folded behind “Show 2 unchanged lines”.',
      'Under the lines, “Undo this file” puts back that file alone: its mark turns while it goes back, then its row folds away, the title counts one less, and one line under the list says what is back, with Redo.',
      '“Undo all” stays pinned to the end of the head. With every file back the card says so, and the same key turns into Redo.',
      'Undo and Redo take a moment, and the card shows the work file by file: the file in work turns, the marks of the files waiting their turn stand back, the title shimmers and counts what is left, “Undoing 3 files”, and the head key holds a spinner until the last one is done.',
      'A screen reader hears each file as it is written, and each undo and redo once as it starts and once as it ends, by name.',
    ],
  },
  'map-and-places': {
    blurb:
      'The agent found a few places and shows them on a calm map and in a list that move together. Every place says how far it is and whether it is open now; pick one and the walk there draws in.',
    useWhen:
      'The agent looked for places near the person (somewhere to eat, a pharmacy, a room to meet in) and they should choose with the map in front of them.',
    does: [
      'Draws the map itself in calm greys, streets, a river and parks, with no map service: numbered pins and a “You” mark stand on it.',
      'Gives every place its walk from the person and whether it is open now, on its row, in every state.',
      'Pointing at a row stands its pin up, and pointing at a pin lights its row; the number on both turns white together.',
      'A place that closes soon says so in the card’s one small amber mark: “Closes in 20 min”.',
      'Picking a place folds the others away, and their pins with them; the walk there draws in on the map as a dashed line.',
      'Under the picked place, Directions opens the walk in the person’s maps, and the white Book a table is the main thing to do.',
      'Book a table turns into the booking itself, each step on the way to a yes; booked, the whole card folds down to when and where, and the way there.',
      'Show the other places, at the foot, brings every place back; pressing the picked place again does the same.',
      'The arrow keys move along the places; a screen reader hears each pick once, with its walk.',
    ],
  },
  'scheduled-task': {
    blurb:
      'The agent set up a task that runs on a clock and shows it before it is scheduled: when it runs next and what it can touch. Once scheduled the card folds small, those facts one press away behind a chevron, and a switch in its corner pauses it in one press.',
    useWhen:
      'The person asks for something to happen again and again (a weekly summary, a daily check, a monthly report) and the agent will do it later, on its own, without them watching.',
    does: [
      'Shows the task as label and value rows before anything is scheduled: the next three runs, where it sends what it makes, and what it can read.',
      'Says the time zone with the time, “Every Monday at 09:00 (your time)”, as the app writes it.',
      'Schedule reads “Scheduling…” until the app answers. Then a green check draws “Scheduled”, the switch comes into the corner, and the keys become Run now and Edit.',
      'Confirms it in colour: the moment it is scheduled, one wide wave of blue, violet, pink and peach rises across the card and sinks.',
      'Once scheduled, folds the facts behind a chevron after its news line, so the card is its name, one line and its keys.',
      'Keeps the first key the next thing to do with the task: Run now, “Running…” while it runs, Run again after a failed run, Resume while paused.',
      'Pauses in one press on the switch: the line reads “Paused” and the next run waits for Resume.',
      'While a run is going, says what it is touching: “Reading Billing”, under a moving band of light.',
      'After a run, one line says when it ran and what it made, with View; a failed run gets a red “!” and why.',
      'Moves focus to the task’s name when Schedule leaves, and says each change once to a screen reader.',
    ],
  },
};
