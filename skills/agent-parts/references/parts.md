# The parts

<!-- Written by scripts/skill.mjs from the site. Change the part there, then run `npm run skill`. -->

77 parts on 9 shelves. Each line is a part, its slug, and the moment it is for.

With a part's slug you have the rest:

- Its install line: `npx shadcn@latest add https://agentsparts.com/r/<slug>.json`
- Its full description, with every state and how it moves: `prompts/<slug>.md`, beside this file
- Its page, live in every state: `https://agentsparts.com/<slug>/`

## Chat

The prompt box, the answer and everything said in between.

- **Prompt box** (`prompt-box`): People talk to an agent that takes a while, and think of the next thing before it is done.
- **Agent picker** (`agent-picker`): A product lets people choose the model, and big tasks go faster when a head agent hands parts of them to sub-agents.
- **Suggestion chips** (`suggestion-chips`): People open the chat and do not know what to ask, or what to ask next.
- **Clarifying question** (`clarifying-question`): A request can mean two things and a wrong guess costs more than one question.
- **Streamed answer** (`streamed-answer`): An answer takes more than a second or two to arrive, and people start to read before it is done.
- **Answer actions** (`answer-actions`): People copy answers, ask for another try, or tell you an answer was bad.
- **Edit and resend** (`edit-and-resend`): People rephrase a question after reading the answer, and want to compare what each wording got them.
- **Failed answer** (`failed-answer`): An answer can be cut off half-way: by the network, by a usage limit, or by the person pressing Stop.
- **Commands and mentions** (`commands-and-mentions`): People hand an agent tools, colleagues and files while they write, without leaving the sentence.
- **Reply to a line** (`reply-to-a-line`): Answers run long: a plan, a review, a summary. People want to question one step of it without retyping the step or leaving the agent to guess which one they mean.
- **Memory notice** (`memory-notice`): An agent remembers facts about people across chats: what they eat, how they like a report, who their manager is. Nothing should be kept that the person has not seen.
- **Side panel** (`side-panel`): An agent writes something too long for a chat bubble, such as a document, a plan or a report, and people ask for changes to it in the chat.

## Voice

Talking to an agent, and checking what it heard before it acts.

- **Talk to type** (`talk-to-type`): People would rather say it than type it: on a phone, on the move, or for a long request. Speech gets words wrong, and a wrong word in an order to an agent is a wrong action.
- **Heard it right?** (`heard-it-right`): A person speaks a request to an agent and speech to text is unsure of a word that changes what happens: a number, a name, a place. Acting on the wrong one books 50 seats instead of 15.
- **Voice session** (`voice-session`): People talk to an agent instead of typing: support lines, booking, a hands-busy helper. With no screen to read, they need to know at a glance whether it hears them, is working, or is talking, and to cut it off at any time.
- **Voice note** (`voice-note`): The agent has more to say than a person wants to read: a summary on the drive, a briefing between meetings, a long answer on a phone.
- **Read back before acting** (`read-back-before-acting`): A voice agent is about to move money, delete something or send a message for someone. Speech is easy to mishear and a spoken “yes” is easy to say by accident, so the action must be heard in full and confirmed by hand.
- **Listen in and take over** (`listen-in-and-take-over`): An agent answers calls and a person watches over several at once: support, billing, bookings. Most calls need nobody, but when one asks for more than the agent may give, the person must step in at once, in the same place every time, while the caller keeps hearing someone.
- **After the call** (`after-the-call`): An agent answers calls on its own, for support, bookings or billing, and a person reads them afterwards. A summary alone asks them to trust it. Here each line can be checked against the call with one press, and the one thing the agent could not decide comes first.

## Working

What an agent shows while it thinks, plans and calls its tools.

- **Thinking line** (`thinking-line`): The agent needs more than a second or two before it answers.
- **Loader** (`loader`): An agent connects, reads or makes something that takes a few seconds, and you want to show which thing it is waiting on.
- **Plan that ticks off** (`plan-that-ticks-off`): An agent works through several steps and sometimes cannot go on without a decision from you.
- **Tool call** (`tool-call`): The agent looks things up or acts in other systems, and people want to see what it touched.
- **Inline check** (`inline-check`): An agent runs a few things a person gave it (email addresses, links, phone numbers, order numbers) through a tool, and each answer belongs next to the thing it is about.
- **Wait with a limit** (`wait-with-a-limit`): A step waits for things the agent does not control: checks, quotes, other agents. One of them is slow, and people cannot tell a wait from a stall.
- **Long-run progress** (`long-run-progress`): An agent runs a job long enough that people will switch to something else while it works.

## Answers

Answers a person can check: sources, confidence and the math behind them.

- **Source-linked claims** (`source-linked-claims`): An answer carries numbers or names somebody will act on.
- **Low-confidence highlight** (`low-confidence-highlight`): An agent reads or fills many fields, most of them right, and a person checks the result.
- **Decide first, then reveal** (`decide-first`): A person reviews what an agent decided, and seeing its answer first would pull them toward it.
- **Chart answer** (`chart-answer`): People ask the agent about numbers, and will act on what the chart seems to say.
- **Show the math** (`show-the-math`): An agent works out a number someone will pay, charge or sign: a fee, an invoice, a refund, a quote.
- **Found for you** (`found-for-you`): An agent pulls facts from a team’s docs, and a person should see each source before the agent relies on it.

## Results

The finished things an agent hands back: drafts, forms, files and changes.

- **Draft to send** (`draft-to-send`): The agent writes something that goes out under the person’s name: an email, a reply, a message to a customer.
- **Options side by side** (`options-side-by-side`): The agent found two to four real options (quotes, plans, times, suppliers) and the choice is the person’s: price against speed, cost against risk.
- **Small form in chat** (`form-in-chat`): The agent cannot go on without three to six details, and asking one question at a time would take a dozen turns: booking, ordering, filing a request.
- **Pick a time** (`pick-a-time`): The agent sets up a meeting across people’s calendars and the person should choose the time, not find an invite already sent.
- **Order summary** (`order-summary`): The agent is about to spend the person’s money on something it put together: a reorder, a basket, a booking with extras.
- **Record card** (`record-card`): The agent looked something up in a system the person also works in, a customer, a deal, a ticket, and the next step is often a small write back to that system.
- **Generated images** (`generated-images`): The agent makes pictures (a poster, a cover, a product shot) and the person chooses: one of a few takes, a closer variation of one, or the better of two.
- **File made** (`file-made`): The agent’s answer is a file: a spreadsheet, a report, an export. The person should see what is in it before they download it or send it on.
- **Code change** (`code-change`): The agent wants to change code, config or any text file it can write. The person should read the change and decide, so nothing lands in their files on the agent’s word alone.
- **Files edited** (`files-edited`): An agent writes to files on its own (code, config, notes) and the person should see what landed, read any of it in place, and take back what they do not want.
- **Map and places** (`map-and-places`): The agent looked for places near the person (somewhere to eat, a pharmacy, a room to meet in) and they should choose with the map in front of them.
- **Scheduled task** (`scheduled-task`): The person asks for something to happen again and again (a weekly summary, a daily check, a monthly report) and the agent will do it later, on its own, without them watching.

## Checks

The moments a person approves, reviews or stops what the agent is about to do.

- **Risk-tiered approval** (`risk-tiered-approval`): An agent does many things a day and people have stopped reading what they approve.
- **Critical alert** (`critical-alert`): An agent finds something that cannot wait for the next review: money about to leave, data about to be shared, a run going wrong. A person has to decide now, and the alert must not sit unread.
- **Dry-run preview** (`dry-run-preview`): One instruction touches hundreds of records, and a mistake would be slow to undo.
- **Sample before scale** (`sample-before-scale`): An agent is about to repeat one action over many records: send, archive, re-price, re-tag. A rehearsal cannot show everything, and a mistake made a thousand times is a thousand mistakes.
- **Masked before sending** (`masked-before-sending`): An agent hands text to something outside the product: a translator, another model, a search. Names, card numbers, emails and phone numbers should not travel with it unless a person says so.
- **Named reviewer** (`named-reviewer`): An agent has prepared something a person must answer for: a payment run, a contract, a release. A review that belongs to a team belongs to nobody, and gets approved without being read.
- **Undo window** (`undo-window`): An action is cheap to reverse for a moment, so asking first would cost more than it saves.
- **What changed** (`what-changed`): An agent changed several things, and you want to see exactly what before you move on.
- **Review findings** (`review-findings`): An agent reviews work and comes back with several things it can fix itself.
- **Checklist review** (`checklist-review`): An agent checks something against a list of rules, and a person signs off on the result.
- **Evidence beside verdict** (`evidence-beside-verdict`): An agent checks a long document against rules, and a person signs off on what it found.
- **Document annotations** (`document-annotations`): An agent reads a contract, a report or any long document for someone, and that person wants to answer on the page, not in a chat beside it.
- **Fill from a file** (`fill-from-a-file`): An agent fills a form from a document someone already has: an invoice, a quote, an ID, a payslip. A person signs it off before it is used.
- **Read a receipt** (`read-a-receipt`): An agent fills a form from a photo: a receipt for an expense, a meter, a label, a handwritten note. A person signs it off before it is used.
- **Review coverage** (`review-coverage`): An agent prepares many small actions at once, and a person approves them in one press.
- **Approval inbox** (`approval-inbox`): Several agents ask for a yes through the day, and the requests would otherwise be scattered.
- **While you were away** (`while-you-were-away`): An agent keeps working while people are away, and they need to know what changed when they come back, without reading a log.

## Workflows

Runs of many steps: progress, failures, handoffs and a safe way to stop.

- **Failed step** (`failed-step`): An agent runs several steps and one can fail without undoing the rest.
- **Step states** (`step-states`): An agent runs the same steps over many items, and a person watches several runs at once.
- **Run timeline** (`run-timeline`): A run is over, stuck or failed, and somebody asks what took so long.
- **Agents in parallel** (`agents-in-parallel`): A lead agent hands parts of one job to several agents at once: research, checks, comparisons. A single progress line hides which part is slow, and one question should not stop the rest.
- **Agent handoff** (`agent-handoff`): An agent reaches a step it may not take alone, like a refund over its limit, and a named person has to decide.
- **Hand over to a person** (`hand-over`): A chat agent reaches a call it should not make alone, like who owns a team, and a person from your side should step in and talk.
- **Stop to a safe state** (`stop-to-a-safe-state`): An agent works through a batch, and a stop halfway could leave a record half-changed.

## Control

How much the agent may do on its own, and the limits around it.

- **Autonomy dial** (`autonomy-dial`): People want different amounts of help, and trust grows over time.
- **Autonomy rail** (`autonomy-rail`): The same choice as the autonomy dial, in a panel or a sidebar with little height to spare.
- **Tool permissions** (`tool-permissions`): An agent works with tools that read, change or send things, and people need a say in which it may use alone.
- **Spend limit** (`spend-limit`): An agent’s work costs money as it goes: model calls, searches, paid data. Someone set a limit, and the agent should never find out it was too low by spending past it.
- **Confidence threshold** (`confidence-threshold`): An agent scores how sure it is, and a person decides where it may act alone and where it must ask.
- **Connect a source** (`connect-a-source`): An agent needs a team's tools before it can work, and some of them only an admin may connect.
- **Take the wheel** (`take-the-wheel`): An agent uses a browser or an app for someone: it books, fills in forms, clicks through a site. Some steps are not its to take, such as a password, a payment or a choice only the person can make.
- **Teach it a rule** (`teach-a-rule`): A person edits or overrules what an agent made: a greeting, an amount, a category. The agent could learn from it, but one fix is not yet a rule, and a wrong rule repeats itself on everyone.

## Data

Tables of what the agent found or changed.

- **Data table** (`data-table`): People look across many runs, requests or agents at once: to compare them, act on several together, or set their order.
